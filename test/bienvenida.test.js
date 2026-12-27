import assert from 'node:assert/strict';
import { test } from 'node:test';
import { goodbyePanel, renderMessage, welcomePanel } from '../src/services/bienvenida.js';
import { formatDuration } from '../src/utils/formato.js';

const DAY = 86_400_000;
const member = {
  joinedTimestamp: null,
  user: {
    id: '1', username: 'ana_g', globalName: 'Ana', createdAt: new Date('2020-01-01T23:30:00Z'),
    displayAvatarURL: () => 'https://cdn.discordapp.com/a.png', toString: () => '<@1>',
  },
  guild: { name: 'Los $& Mejores', memberCount: 1234, iconURL: () => null },
};

test('el mensaje sustituye las variables y respeta lo demás', () => {
  const vars = { usuario: '$&', servidor: 'S', miembros: '5' };
  assert.equal(renderMessage('{usuario} en {servidor}\\n{miembros} {otra}', vars), '$& en S\n5 {otra}');
});

test('el panel de bienvenida lleva mención, número y fecha de Madrid', () => {
  const panel = welcomePanel(member);
  const embed = panel.embeds[0].toJSON();
  assert.equal(panel.content, '<@1>');
  assert.equal(embed.fields[0].value, 'N.º 1.234');
  assert.match(embed.fields[1].value, /^02\/01\/2020/);
});

test('el panel de salida funciona con y sin fecha de entrada', () => {
  const now = 1000 * DAY;
  const stay = (m) => goodbyePanel(m, undefined, now).embeds[0].toJSON().fields[1].value;
  assert.equal(stay(member), 'Desconocido');
  assert.equal(stay({ ...member, joinedTimestamp: now - 400 * DAY }), '1 año y 1 mes');
});

test('las duraciones cortas se leen bien', () => {
  assert.equal(formatDuration(30_000), 'menos de un minuto');
  assert.equal(formatDuration(3_660_000), '1 hora y 1 minuto');
});
