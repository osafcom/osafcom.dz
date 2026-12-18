<?php
// Contact form endpoint for osafcom.dz. Works on any host with PHP 7.4+ and mail().
// If this file cannot run (static host), the form falls back to the visitor's email app.
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function reply($code, $data) { http_response_code($code); echo json_encode($data); exit; }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') reply(405, ['ok' => false, 'error' => 'method']);

$data = json_decode(file_get_contents('php://input'), true);
if (!is_array($data)) $data = $_POST;

if (!empty($data['website'])) reply(200, ['ok' => true]); // honeypot: silently accept bots

$name    = trim((string)($data['name'] ?? ''));
$email   = trim((string)($data['email'] ?? ''));
$message = trim((string)($data['message'] ?? ''));
$lang    = preg_replace('/[^a-z]/', '', (string)($data['lang'] ?? ''));
$needs   = is_array($data['needs'] ?? null) ? $data['needs'] : [];
$needs   = array_slice(array_filter(array_map(function ($n) { return trim(str_replace(["\r", "\n"], ' ', (string)$n)); }, $needs)), 0, 8);

if ($name === '' || $message === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) reply(400, ['ok' => false, 'error' => 'invalid']);
if (strlen($name) > 200 || strlen($message) > 8000) reply(400, ['ok' => false, 'error' => 'too_long']);

$to       = 'contact@osafcom.dz';
$safeName = str_replace(["\r", "\n"], ' ', $name);
$subject  = '[Site] ' . ($needs ? implode(', ', $needs) . ' : ' : '') . $safeName;
$body     = "Nom : $safeName\nE-mail : $email\nBesoin : " . ($needs ? implode(', ', $needs) : '-') . "\nLangue : $lang\n\n$message\n";
$headers  = implode("\r\n", [
  'From: OSAFCOM <no-reply@osafcom.dz>',
  'Reply-To: ' . $email,
  'MIME-Version: 1.0',
  'Content-Type: text/plain; charset=UTF-8',
  'Content-Transfer-Encoding: 8bit',
]);

$sent = @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, $headers);
if (!$sent) reply(502, ['ok' => false, 'error' => 'send_failed']);
reply(200, ['ok' => true]);
