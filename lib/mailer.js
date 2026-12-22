'use strict';
/* Biblibooks — envio de e-mail transacional (recuperação de senha).
   Sem dependência nova: Node puro.
   Transportes, nesta ordem de prioridade, só por variáveis de ambiente:
   1. Resend   — RESEND_API_KEY + EMAIL_FROM (remetente de domínio verificado)
   2. SMTP     — SMTP_HOST, SMTP_PORT (587 STARTTLS / 465 TLS), SMTP_USER,
                 SMTP_PASS e SMTP_FROM (ou EMAIL_FROM)
   3. Captura  — EMAIL_CAPTURE_FILE: grava o e-mail num arquivo local.
                 SÓ funciona fora de produção (NODE_ENV !== 'production');
                 serve para testar o fluxo localmente, nunca em produção.
   Sem nenhuma credencial, sendMail devolve { sent:false, configured:false }
   e quem chama registra internamente "e-mail não configurado" — o usuário
   final continua vendo apenas a mensagem genérica da recuperação.
   Nenhum segredo é logado aqui. */
const fs = require('node:fs');
const net = require('node:net');
const tls = require('node:tls');

function env(name) { return String(process.env[name] || '').trim(); }

function mailConfig() {
  const from = env('EMAIL_FROM') || env('SMTP_FROM') || env('RESEND_FROM');
  if (env('RESEND_API_KEY') && from)
    return { configured: true, transport: 'resend', from };
  if (env('SMTP_HOST') && env('SMTP_USER') && env('SMTP_PASS') && (from || env('SMTP_USER')))
    return { configured: true, transport: 'smtp', from: from || env('SMTP_USER'),
             host: env('SMTP_HOST'), port: Number(env('SMTP_PORT') || 587) };
  if (env('EMAIL_CAPTURE_FILE') && process.env.NODE_ENV !== 'production')
    return { configured: true, transport: 'capture', from: from || 'Biblibooks <captura@localhost>' };
  return { configured: false, transport: null, from: from || '' };
}

/* Status seguro para o painel admin: nunca inclui chave/senha. */
function mailStatus() {
  const c = mailConfig();
  return { configured: c.configured, transport: c.transport,
           from: c.configured ? c.from : '' };
}

function encodeHeader(value) {
  const s = String(value || '');
  return /^[\x20-\x7e]*$/.test(s) ? s
    : '=?UTF-8?B?' + Buffer.from(s, 'utf8').toString('base64') + '?=';
}
function addressOnly(value) {
  const m = String(value || '').match(/<([^>]+)>/);
  return (m ? m[1] : String(value || '')).trim();
}
function mimeMessage({ from, to, subject, text, html }) {
  const boundary = 'bb-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  const b64 = s => Buffer.from(String(s || ''), 'utf8').toString('base64')
    .replace(/(.{76})/g, '$1\r\n');
  return [
    'From: ' + encodeHeader(from),
    'To: ' + addressOnly(to),
    'Subject: ' + encodeHeader(subject),
    'Date: ' + new Date().toUTCString(),
    'MIME-Version: 1.0',
    'Content-Type: multipart/alternative; boundary="' + boundary + '"',
    '',
    '--' + boundary,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64(text),
    '--' + boundary,
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64(html || text),
    '--' + boundary + '--',
    '',
  ].join('\r\n');
}

async function sendViaResend(cfg, msg) {
  const r = await fetch(env('RESEND_API_URL') || 'https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env('RESEND_API_KEY'),
               'Content-Type': 'application/json' },
    body: JSON.stringify({ from: cfg.from, to: [msg.to], subject: msg.subject,
                           text: msg.text, html: msg.html }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) {
    const detail = await r.text().catch(() => '');
    throw new Error('Resend respondeu ' + r.status + (detail ? ': ' + detail.slice(0, 200) : ''));
  }
  return { sent: true, transport: 'resend' };
}

/* Cliente SMTP mínimo (EHLO, STARTTLS, AUTH LOGIN/PLAIN, DATA).
   Suficiente para Gmail (senha de app), Brevo e SMTP genérico. */
function smtpSend(cfg, msg) {
  const host = cfg.host, port = cfg.port;
  const user = env('SMTP_USER'), pass = env('SMTP_PASS');
  const implicitTls = port === 465 || env('SMTP_SECURE') === 'true';
  const raw = mimeMessage({ from: cfg.from, ...msg })
    .replace(/\r\n\./g, '\r\n..'); // dot-stuffing
  return new Promise((resolve, reject) => {
    let socket, buffer = '', step = 0, settled = false;
    const timer = setTimeout(() => fail(new Error('SMTP: tempo esgotado')), 20000);
    function fail(err) {
      if (settled) return; settled = true; clearTimeout(timer);
      try { socket && socket.destroy(); } catch {}
      reject(err);
    }
    function done() {
      if (settled) return; settled = true; clearTimeout(timer);
      try { socket.end('QUIT\r\n'); } catch {}
      resolve({ sent: true, transport: 'smtp' });
    }
    function send(line) { socket.write(line + '\r\n'); }
    /* passos: 0 saudação, 1 EHLO, 2 STARTTLS, 3 EHLO de novo,
       4 AUTH, 5 usuário, 6 senha, 7 MAIL FROM, 8 RCPT TO, 9 DATA, 10 corpo */
    function onReply(code, text) {
      const expect = (codes, next) => {
        if (!codes.includes(code)) return fail(new Error('SMTP ' + code + ': ' + text.slice(0, 200)));
        step = next;
      };
      switch (step) {
        case 0: expect([220], 1); if (step === 1) send('EHLO biblibooks'); break;
        case 1:
          if (!implicitTls && /STARTTLS/i.test(text)) {
            expect([250], 2); if (step === 2) send('STARTTLS');
          } else { expect([250], 4); if (step === 4) auth(text); }
          break;
        case 2: {
          expect([220], 3); if (step !== 3) break;
          const plain = socket;
          plain.removeAllListeners('data');
          socket = tls.connect({ socket: plain, servername: host,
            rejectUnauthorized: env('SMTP_TLS_INSECURE') !== 'true' }, () => {
            socket.on('data', onData); socket.on('error', fail);
            send('EHLO biblibooks');
          });
          socket.on('error', fail);
          break;
        }
        case 3: expect([250], 4); if (step === 4) auth(text); break;
        case 4: // resposta ao AUTH LOGIN (334) ou já autenticado (235, PLAIN)
          if (code === 235) { step = 7; send('MAIL FROM:<' + addressOnly(cfg.from) + '>'); }
          else { expect([334], 5); if (step === 5) send(Buffer.from(user).toString('base64')); }
          break;
        case 5: expect([334], 6); if (step === 6) send(Buffer.from(pass).toString('base64')); break;
        case 6: expect([235], 7); if (step === 7) send('MAIL FROM:<' + addressOnly(cfg.from) + '>'); break;
        case 7: expect([250], 8); if (step === 8) send('RCPT TO:<' + addressOnly(msg.to) + '>'); break;
        case 8: expect([250, 251], 9); if (step === 9) send('DATA'); break;
        case 9: expect([354], 10); if (step === 10) socket.write(raw + '\r\n.\r\n'); break;
        case 10: expect([250], 11); if (step === 11) done(); break;
        default: break;
      }
    }
    function auth(ehloText) {
      if (/AUTH[^\r\n]*PLAIN/i.test(ehloText) && !/AUTH[^\r\n]*LOGIN/i.test(ehloText)) {
        send('AUTH PLAIN ' + Buffer.from('\0' + user + '\0' + pass).toString('base64'));
      } else send('AUTH LOGIN');
    }
    function onData(chunk) {
      buffer += chunk.toString('utf8');
      let idx;
      while ((idx = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, idx); buffer = buffer.slice(idx + 2);
        const m = line.match(/^(\d{3})([ -])(.*)$/);
        if (!m) continue;
        if (m[2] === '-') { onReply.multiline = (onReply.multiline || '') + line + '\n'; continue; }
        const text = (onReply.multiline || '') + line; onReply.multiline = '';
        onReply(Number(m[1]), text);
        if (settled) return;
      }
    }
    socket = implicitTls
      ? tls.connect({ host, port, servername: host,
          rejectUnauthorized: env('SMTP_TLS_INSECURE') !== 'true' })
      : net.connect({ host, port });
    socket.on('data', onData);
    socket.on('error', fail);
  });
}

async function sendMail(msg) {
  const cfg = mailConfig();
  if (!cfg.configured) return { sent: false, configured: false, transport: null };
  if (cfg.transport === 'capture') {
    const record = { captured_at: new Date().toISOString(), from: cfg.from,
                     to: msg.to, subject: msg.subject, text: msg.text, html: msg.html };
    fs.appendFileSync(env('EMAIL_CAPTURE_FILE'), JSON.stringify(record) + '\n', 'utf8');
    return { sent: true, configured: true, transport: 'capture' };
  }
  if (cfg.transport === 'resend') return sendViaResend(cfg, msg);
  return smtpSend(cfg, msg);
}

module.exports = { sendMail, mailStatus, mailConfig };
