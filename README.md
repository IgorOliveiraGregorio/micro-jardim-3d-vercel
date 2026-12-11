# Micro-Jardim 3D

Jogo 3D multiplayer de exploração em um jardim em escala de inseto, desenvolvido com **Three.js**, **Node.js (Express)** e **Socket.io**.

## Requisitos
- **Node.js 20 ou superior** (`node -v`)
- Navegador moderno com suporte a WebGL (Chrome, Edge, Firefox ou Safari)

## Como rodar no seu computador (Solo ou Testes em Abas)
1. Extraia o arquivo `micro-jardim-3d.zip`.
2. Abra o terminal na pasta `micro-jardim-3d`.
3. Instale as dependências:
   ```bash
   npm install
   ```
4. (Opcional) Execute os testes automatizados:
   ```bash
   npm test
   ```
5. Inicie o servidor:
   ```bash
   npm start
   ```
6. Abra o navegador em `http://localhost:3000`.
   - Para testar o multiplayer no mesmo PC, abra `http://localhost:3000` em **duas ou mais abas**.

## Como jogar Multiplayer
### 1. Na mesma rede Wi-Fi / Cabo (LAN)
1. Ao rodar `npm start`, o terminal exibirá seu **IP local** (ex.: `http://192.168.1.15:3000`).
2. Nos outros computadores ou celulares na mesma rede, acesse esse endereço no navegador.
3. Caso o firewall bloqueie a porta `3000`, libere o acesso do Node.js para redes privadas.

### 2. Pela Internet (com amigos à distância)
- **Opção rápida (sem configurar roteador) — Cloudflare Tunnel ou ngrok:**
  - Com o servidor rodando na porta `3000`, abra outro terminal e rode:
    ```bash
    npx localtunnel --port 3000
    ```
    ou com Cloudflare Tunnel:
    ```bash
    cloudflared tunnel --url http://localhost:3000
    ```
    ou com ngrok:
    ```bash
    ngrok http 3000
    ```
  - Compartilhe a URL pública (`https://...`) com seus amigos.
- **Opção permanente (hospedagem gratuita):**
  - Suba o projeto para um repositório GitHub e faça deploy no **Render**, **Railway** ou **Fly.io** usando `npm install` como comando de build e `npm start` como comando de início (o servidor já respeita a variável de ambiente `PORT`).

## Controles
- `W A S D` ou Setas: Mover
- `Shift`: Correr
- Arrastar o mouse na tela: Girar câmera
- `E`: Coletar item ou conversar com NPC próximo
- `Esc`: Fechar caixa de diálogo
