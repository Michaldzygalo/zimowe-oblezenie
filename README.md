# Zimowe oblężenie

Gra na telefony: 1 na 1, 2 na 2 albo do 4 osób razem przeciw bossowi. Bitwa klasyczna lub Epoki (od prehistorii do nowoczesności). Jedna osoba tworzy grę, reszta skanuje kod QR lub otwiera link.

- `game.js`: silnik i balans (jednostki, augmenty, comba)
- `net.js`: łączenie telefonów: bezpośrednio (PeerJS), a gdy sieć nie pozwala, przez publiczny serwer MQTT
- `draw.js`, `app.js`, `index.html`: grafika i ekrany
- `node test/sim.js`: testy silnika; `node test/balance.js comba|jednostki|augmenty|czas|boss|epoki`: pomiar balansu

Biblioteki: [PeerJS](https://github.com/peers/peerjs) 1.5.4 (MIT), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 (MIT).
