# Wat er nog moet gebeuren voor de echte start

Bijgewerkt op 2 december 2026. Dit is de lijst om de webshop af te maken. De namen tussen haakjes laten zien wie het doet.

## Al gedaan (Claude)
- Webshop, beheer, bonnen (kassabon en bezorgbon), mails, volgpagina en meertaligheid (NL, EN, TR, AR).
- Ontwerp in meerdere pagina's: home, menu, contact, privacy en de volgpagina `bedankt`.
- 40 automatische tests, waaronder een test van de Mollie-koppeling met een nagebouwde Mollie.
- Proef-inlog is niet meer vast: `proef-setup.js` maakt per installatie een willekeurig wachtwoord in `data\proef-inlog.txt`.
- Privacyverklaring in de nieuwe stijl, met hosting en bewaartermijn ingevuld.

## Stappen in volgorde

### A. Server online (Fly.io)
1. (Jij) Betaalmethode toevoegen op https://fly.io/trial. Zonder dat stopt de server na 5 minuten.
2. (Claude) Server starten en controleren: `https://bassma-api-test.fly.dev/api/health`.
3. (Samen) Beheerder aanmaken met een eigen wachtwoord (minstens 12 tekens): `flyctl ssh console --app bassma-api-test`, dan `su-exec node node create-admin.js`. Het scherm moet `Database: /data/bassma.db` tonen.

### B. Betalen via Mollie
4. (Jij) Gratis Mollie-account maken. Zet de testsleutel (`test_...`) in een bestand op je Bureaublad, niet in de chat.
5. (Claude) `PAYMENT_PROVIDER=mollie` en `MOLLIE_API_KEY` op de server zetten en een testbetaling doen, ook met iDEAL.
6. (Jij, later) Mollie vraagt bedrijfsgegevens (KvK en identiteitscontrole) voor echte betalingen.

### C. Mail, back-ups en beveiliging
7. (Jij) Mailaccount (SMTP) en afzenderadres kiezen. (Claude) zet het erin en stuurt een testmail.
8. (Samen) `BACKUP_ENCRYPTION_KEY`, externe opslag (S3-compatibel) en een herstelproef.
9. (Claude) `CLIENT_IP_HEADER` instellen via `/api/admin/debug-headers` en het tabblad Veiligheid leegmaken.

### D. Netlify, domein en echt live
10. (Samen) Nieuwe pagina's uitrollen met `node scripts/build-netlify.js` en `netlify deploy --prod --dir dist` vanuit `netlify-site`. De Netlify-site moet **openbaar** zijn, anders krijgen buitenstaanders en de betaalmeldingen een 401.
11. (Jij) Domeinnaam koppelen bij Netlify (DNS).
12. (Claude) Aparte echte server `bassma-api` met eigen database en echte sleutels; `PUBLIC_URL` op het domein.

### E. Printer
13. (Samen) Op de laptop met de Epson het beheer openen in Bonnenmodus (Chrome met `--kiosk-printing`) en een testbestelling doen. Epson-driver: papier afsnijden na elk document. Bij bezorging komen twee bonnen: kassabon en bezorgbon.

### F. Inhoud (alleen jij)
14. Controleer de openingstijden: de site zegt 10:00-22:00 (zondag 12:00-20:00), de deurposter op de gevelfoto zegt 06:00-18:00.
15. Controleer prijzen en bezorgregels (EUR 2 tot 17,5 km, gratis vanaf EUR 60).
16. Echte foto's van het eten en de zaak.
17. Eigen verhaal voor "Welkom bij Bassma".
18. `privacy.html`: vul de [haakjes] in (bedrijfsnaam, KvK, e-mailadres, mailprovider, datum) en laat het controleren.

### G. Afwerking
19. Beheerpagina in de nieuwe stijl (de volgpagina is al gedaan).
20. Instagram-filmpje (wacht op toestemming om ffmpeg en Playwright te downloaden).

### H. Laatste controle en opruimen
21. Eén echte kleine bestelling en één terugbetaling vanuit het beheer; controleer het logboek en de bon.
22. Haal `bassma-test-sleutels.txt` en `bassma-codespace-inlog.txt` van het Bureaublad en zet de wachtwoorden in een wachtwoordmanager.
23. Elke week het tabblad Veiligheid bekijken, elke maand een herstelproef.
