import {applyCommand, playerView} from './rules.mjs';
// A database adapter must atomically lock the player, persist state and receipt,
// and enforce UNIQUE(player_id, request_id). IDs must not be reused for other commands.
export async function executeTransaction(store, playerId, requestId, command, ctx) {
  if (typeof playerId !== 'string' || !playerId || typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(requestId)) throw new Error('invalid-request');
  return store.withPlayerLock(playerId, async tx => {
    const receipt = await tx.getReceipt(requestId);
    const fingerprint = JSON.stringify(command, Object.keys(command).sort());
    if (receipt) {
      if (receipt.fingerprint !== fingerprint) throw new Error('request-id-conflict');
      return { state: playerView(await tx.getState()), ...receipt.response, replayed: true };
    }
    const { state, result } = applyCommand(await tx.getState(), command, ctx);
    const response = { state: playerView(state), result };
    await tx.commit({ state, requestId, receipt: { fingerprint, response: { result } } });
    return response;
  });
}
