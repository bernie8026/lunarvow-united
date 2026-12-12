/* A grid model for the STEM chapter's programmable flight simulator.
   Coordinates are cells, north is +y, and heading is clockwise from north. */
(() => {
  'use strict';
  const limits = Object.freeze({ bound:10, maxDistance:10, maxCommands:24 });
  const vectors = [[0,1],[1,0],[0,-1],[-1,0]];

  function compile(commands) {
    let x = 0, y = 0, heading = 0;
    const states = [{ x, y, heading }];
    const reject = (code,index) => ({ ok:false, states, error:{ code, index } });
    if (!Array.isArray(commands) || !commands.length) return reject('empty',0);
    if (commands.length > limits.maxCommands) return reject('limit',limits.maxCommands);

    for (let i = 0; i < commands.length; i++) {
      const command = commands[i];
      const op = command?.op, amount = command?.amount;
      if (op === 'forward' || op === 'back') {
        if (!Number.isInteger(amount) || amount < 1 || amount > limits.maxDistance) return reject('amount',i);
        const [dx,dy] = vectors[heading / 90], distance = op === 'forward' ? amount : -amount;
        const nextX = x + dx * distance, nextY = y + dy * distance;
        if (Math.abs(nextX) > limits.bound || Math.abs(nextY) > limits.bound) return reject('bounds',i);
        x = nextX; y = nextY;
      } else if (op === 'left' || op === 'right') {
        if (amount !== 90 && amount !== 180 && amount !== 270) return reject('amount',i);
        heading = (heading + (op === 'right' ? amount : -amount) + 360) % 360;
      } else return reject('op',i);
      states.push({ x, y, heading });
    }
    return { ok:true, states, error:null };
  }

  // How far can this line go before the next cell would leave the grid?
  // A reverse move uses the opposite vector without changing the heading.
  function availableCells({x,y,heading}, op) {
    const [dx,dy] = vectors[heading / 90];
    const along = (op === 'back' ? -1 : 1) * (x * dx + y * dy);
    return Math.min(limits.maxDistance, limits.bound - along);
  }

  // Each entry is the whole short programme, including temporarily incomplete
  // fields. Playback and language changes never enter this edit history.
  function createProgram(initial) {
    const snapshots = [];
    const snapshot = rows => Object.freeze(rows.map(({op,amount}) => Object.freeze({op,amount})));
    const equal = (a,b) => a.length === b.length && a.every(({op,amount},i) =>
      op === b[i].op && String(amount) === String(b[i].amount));
    let position = 0, editGroup = null;
    snapshots.push(snapshot(initial));
    function replace(rows, group = null) {
      if (rows.length > limits.maxCommands || equal(snapshots[position], rows)) return;
      snapshots.length = position + 1;
      if (group !== null && group === editGroup) {
        // Several keystrokes in the same field are one change. Returning to
        // its original value leaves nothing new for Undo to restore.
        if (equal(snapshots[position - 1], rows)) {
          snapshots.pop();
          position--;
          editGroup = null;
          return;
        }
        snapshots[position] = snapshot(rows);
      } else {
        snapshots.push(snapshot(rows));
        if (snapshots.length > 49) snapshots.shift();
        else position++;
      }
      editGroup = group;
    }
    function move(offset) {
      editGroup = null;
      if (snapshots[position + offset]) position += offset;
    }
    return Object.freeze({
      get commands() { return snapshots[position]; },
      get canUndo() { return position > 0; },
      get canRedo() { return position < snapshots.length - 1; },
      replace,
      finishEdit() { editGroup = null; },
      undo() { move(-1); },
      redo() { move(1); }
    });
  }

  const engine = Object.freeze({ limits, compile, availableCells, createProgram });
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
  else globalThis.PORTFOLIO_FLIGHT_ENGINE = engine;
})();
