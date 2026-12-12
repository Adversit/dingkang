// Keep game initialization behind the storage gate: an unreachable session
// endpoint cannot be interpreted as a new anonymous player.
export async function startGame(load) {
  let ready = false;
  try {
    await window.HubStorage.ready;
    ready = true;
    await load();
  } catch (error) {
    console.error('Game startup failed', error);
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-labelledby', 'game-load-issue');
    dialog.style.cssText = 'width:min(400px,90vw);margin:auto;padding:24px;border:0;border-radius:18px;background:#fffdf7;color:#193735;font:16px/1.65 system-ui';
    const message = document.createElement('p');
    message.id = 'game-load-issue';
    message.textContent = ready ? '游戏资源未能加载，请检查网络后重试。' :
      '暂时无法读取存档。请检查网络后重试，原有进度会保留。';
    const retry = document.createElement('button');
    retry.textContent = '重新加载';
    retry.style.cssText = 'padding:10px 18px;border-radius:10px;font-size:16px;background:#21574b;color:white;min-height:44px;cursor:pointer';
    retry.addEventListener('click', () => location.reload());
    dialog.append(message, retry);
    dialog.addEventListener('cancel', event => event.preventDefault());
    document.body.append(dialog);
    dialog.showModal();
  }
}
