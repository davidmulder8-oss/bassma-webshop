'use strict';
/* Zet de proefversie klaar: maakt twee proef-beheerders aan als er nog geen zijn. Wordt door start.bat gestart.
   Het wachtwoord is voor elke installatie anders en staat in data\proef-inlog.txt (dat bestand gaat nooit naar GitHub). */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { open } = require('./lib/db');
const auth = require('./lib/auth');

fs.mkdirSync(path.join(__dirname, 'data'), { recursive: true });
const db = open(path.join(__dirname, 'data', 'bassma.db'));
const nieuwWachtwoord = () => { const tekens = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return Array.from(crypto.randomBytes(14), (b) => tekens[b % tekens.length]).join(''); };

if (!db.prepare('SELECT COUNT(*) AS n FROM users').get().n) {
  const w1 = nieuwWachtwoord(), w2 = nieuwWachtwoord();
  auth.createUser(db, 'eigenaar', w1, 'owner', { demo: true });
  auth.createUser(db, 'medewerker', w2, 'staff', { demo: true });
  fs.writeFileSync(path.join(__dirname, 'data', 'proef-inlog.txt'),
    'Proef-inloggegevens (alleen voor de proefversie op deze computer)\r\n\r\nGebruikersnaam: eigenaar\r\nWachtwoord: ' + w1 + '\r\n\r\nGebruikersnaam: medewerker\r\nWachtwoord: ' + w2 + '\r\n');
  console.log('Proef-beheerders aangemaakt (eigenaar en medewerker). Inloggegevens: data\\proef-inlog.txt');
}