import { CHARACTERS, DEFAULT_CHARACTER_ID } from '/data/characters.js';

export class UIController {
  constructor({ onJoinSubmit }) {
    this.onJoinSubmit = onJoinSubmit;
    this.selectedCharacterId = DEFAULT_CHARACTER_ID;

    this.menuOverlay = document.getElementById('menu-overlay');
    this.joinForm = document.getElementById('join-form');
    this.nameInput = document.getElementById('player-name');
    this.characterGrid = document.getElementById('character-grid');
    this.menuError = document.getElementById('menu-error');
    this.btnEnter = document.getElementById('btn-enter');

    this.hud = document.getElementById('hud');
    this.hudRegion = document.getElementById('hud-region');
    this.hudPlayersCount = document.getElementById('hud-players-count');
    this.hudScore = document.getElementById('hud-score');
    this.hudConnection = document.getElementById('hud-connection');
    this.taskList = document.getElementById('task-list');
    this.interactPrompt = document.getElementById('interact-prompt');
    this.dialogueBox = document.getElementById('dialogue-box');
    this.dialogueNpcName = document.getElementById('dialogue-npc-name');
    this.dialogueText = document.getElementById('dialogue-text');
    this.toastContainer = document.getElementById('toast-container');

    this._renderCharacterCards();
    this._bindEvents();
  }

  _renderCharacterCards() {
    this.characterGrid.innerHTML = '';
    for (const char of CHARACTERS) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `character-card ${char.id === this.selectedCharacterId ? 'selected' : ''}`;
      card.dataset.characterId = char.id;
      card.innerHTML = `
        <div class="character-swatch" style="background: ${char.accentColor}"></div>
        <h3>${char.name}</h3>
        <p>${char.title}</p>
      `;
      card.addEventListener('click', () => {
        this.selectedCharacterId = char.id;
        for (const el of this.characterGrid.children) {
          el.classList.toggle('selected', el.dataset.characterId === char.id);
        }
      });
      this.characterGrid.appendChild(card);
    }
  }

  _bindEvents() {
    this.joinForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      this.hideMenuError();
      const name = this.nameInput.value.trim();
      this.btnEnter.disabled = true;
      const result = await this.onJoinSubmit({
        name,
        characterId: this.selectedCharacterId
      });
      this.btnEnter.disabled = false;

      if (!result.ok) {
        this.showMenuError(result.error || 'Não foi possível entrar no jardim.');
      } else {
        this.menuOverlay.classList.add('hidden');
        this.hud.classList.remove('hidden');
      }
    });

    document.getElementById('dialogue-close').addEventListener('click', () => {
      this.hideDialogue();
    });
  }

  showMenuError(message) {
    this.menuError.textContent = message;
    this.menuError.classList.remove('hidden');
  }

  hideMenuError() {
    this.menuError.classList.add('hidden');
  }

  setConnectionStatus(status, detail = '') {
    this.hudConnection.className = 'pill';
    if (status === 'connected') {
      this.hudConnection.classList.add('status-ok');
      this.hudConnection.textContent = 'Conectado';
    } else if (status === 'disconnected') {
      this.hudConnection.classList.add('status-warn');
      this.hudConnection.textContent = 'Reconectando...';
    } else {
      this.hudConnection.classList.add('status-err');
      this.hudConnection.textContent = `Erro de conexão${detail ? `: ${detail}` : ''}`;
    }
  }

  updateStats({ playersCount, score, regionName }) {
    if (playersCount !== undefined) this.hudPlayersCount.textContent = String(playersCount);
    if (score !== undefined) this.hudScore.textContent = String(score);
    if (regionName) this.hudRegion.textContent = regionName;
  }

  renderTasks(tasks) {
    this.taskList.innerHTML = '';
    for (const task of tasks) {
      const li = document.createElement('li');
      li.className = `task-item ${task.scope} ${task.completed ? 'completed' : ''}`;

      const badge = task.completed
        ? '✓'
        : task.type === 'deliver' && task.collectedForDelivery >= task.target
          ? 'Entregar!'
          : `${task.progress}/${task.target}`;

      li.innerHTML = `
        <div class="task-title">
          <span>${task.title}</span>
          <span>${badge}</span>
        </div>
        <div class="task-desc">${task.description}</div>
      `;
      this.taskList.appendChild(li);
    }
  }

  setInteractPrompt(label) {
    if (!label) {
      this.interactPrompt.classList.add('hidden');
      return;
    }
    this.interactPrompt.innerHTML = `Pressione <kbd>E</kbd> — ${label}`;
    this.interactPrompt.classList.remove('hidden');
  }

  showDialogue(npcName, text) {
    this.dialogueNpcName.textContent = npcName;
    this.dialogueText.textContent = text;
    this.dialogueBox.classList.remove('hidden');
  }

  hideDialogue() {
    this.dialogueBox.classList.add('hidden');
  }

  showToast(message, isError = false) {
    const el = document.createElement('div');
    el.className = `toast ${isError ? 'error' : ''}`;
    el.textContent = message;
    this.toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }
}
