'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { compile, limits, availableCells, createProgram } = require('../../protection/assets/flight-engine.js');
const cmd = (op, amount) => ({ op, amount });
const pose = (x, y, heading) => ({ x, y, heading });

test('flight program preserves instruction order, with one pose per step and independent runs', () => {
  const steps = Object.freeze([cmd('forward',3), cmd('left',90), cmd('back',2), cmd('right',180), cmd('forward',4)].map(Object.freeze));
  const plan = compile(steps);
  assert.deepEqual(plan, {ok:true, error:null, states:[
    pose(0,0,0), pose(0,3,0), pose(0,3,270), pose(2,3,270), pose(2,3,90), pose(6,3,90)
  ]});
  assert.deepEqual(compile([cmd('right',270),cmd('forward',2)]).states.at(-1), pose(-2,0,270));
  assert.deepEqual(compile([cmd('forward',2),cmd('right',270)]).states.at(-1), pose(0,2,270));
  assert.deepEqual(compile([cmd('left',270),cmd('right',270)]).states.at(-1), pose(0,0,0));
});

test('each map edge is reachable; one cell farther identifies the bad row without wrapping or clipping', () => {
  for (const [direction,x,y] of [[0,0,10],[90,10,0],[180,0,-10],[270,-10,0]]) {
    const turn = direction ? [cmd('right', direction)] : [];
    const edge = [...turn, cmd('forward',limits.bound)];
    const valid = compile(edge);
    assert.deepEqual(valid.states.at(-1), pose(x,y,direction));
    const invalid = compile([...edge, cmd('forward',1), cmd('back',1)]);
    assert.deepEqual(invalid.error, {code:'bounds',index:edge.length});
    assert.deepEqual(invalid.states, valid.states);
  }
});

test('invalid blocks fail at their own row, without numerical coercion or running the rest', () => {
  for (const [bad,code] of [
    [null,'op'],[{},'op'],[cmd('land',1),'op'],
    [cmd('left',45),'amount'],[cmd('right',360),'amount'],[cmd('right','90'),'amount'],
    [cmd('forward',0),'amount'],[cmd('back',-1),'amount'],[cmd('back',1.2),'amount'],
    [cmd('forward',11),'amount'],[cmd('forward',NaN),'amount'],[cmd('forward','1'),'amount']
  ]) {
    const route=compile([cmd('back',2),bad,cmd('right',90)]);
    assert.equal(route.ok,false); assert.deepEqual(route.error,{code,index:1});
    assert.deepEqual(route.states,[pose(0,0,0),pose(0,-2,0)]);
  }
  assert.deepEqual(compile([]).error, {code:'empty',index:0});
  assert.deepEqual(compile(null).error, {code:'empty',index:0});
  const maximum=Array.from({length:limits.maxCommands},()=>cmd('right',90));
  assert.equal(compile(maximum).states.length, limits.maxCommands+1);
  assert.deepEqual(compile([...maximum,cmd('right',90)]).error,{code:'limit',index:limits.maxCommands});
});

test('cell hints agree with the compiler in both directions from every reachable grid position', () => {
  for (let x=-limits.bound; x<=limits.bound; x++) {
    for (let y=-limits.bound; y<=limits.bound; y++) {
      for (const heading of [0,90,180,270]) {
        const route=[];
        if (y) route.push(cmd(y>0?'forward':'back',Math.abs(y)));
        route.push(cmd('right',90));
        if (x) route.push(cmd(x>0?'forward':'back',Math.abs(x)));
        if (heading!==90) route.push(cmd('right',(heading+270)%360));
        const current=compile(route).states.at(-1);
        assert.deepEqual(current,pose(x,y,heading));
        for (const op of ['forward','back']) {
          const n=availableCells(current,op);
          assert(n>=0 && n<=limits.maxDistance);
          if (n) assert(compile([...route,cmd(op,n)]).ok);
          assert(!compile([...route,cmd(op,n+1)]).ok);
        }
      }
    }
  }
});

test('programme edits are reversible without sharing mutable rows or retaining abandoned changes', () => {
  const first = [cmd('forward',4)], p=createProgram(first);
  first[0].amount=9;
  assert.equal(p.commands[0].amount,4);
  assert.throws(()=>{p.commands[0].op='left'},TypeError);
  p.replace([cmd('forward','4')],0);
  assert(!p.canUndo);
  for (const value of ['','1','10']) p.replace([cmd('forward',value)],0);
  p.finishEdit();
  p.replace([cmd('forward','')],0);
  p.replace([cmd('forward','10')],0);
  p.undo();
  assert.deepEqual(p.commands,[cmd('forward',4)]);
  assert(!p.canUndo && p.canRedo);
  p.redo();
  assert.equal(p.commands[0].amount,'10');
  p.replace([]);
  assert.deepEqual(p.commands,[]);
  p.undo();
  p.replace([cmd('left',180)]);
  p.redo();
  assert(!p.canRedo);
  assert.deepEqual(p.commands,[cmd('left',180)]);
});

test('the editor keeps at most 48 changes and never accepts an oversized programme', () => {
  const p=createProgram([]);
  p.replace(Array(25).fill(cmd('back',1)));
  assert(!p.canUndo);
  for(let i=1;i<=100;i++)p.replace([cmd('forward',String(i))]);
  for(let i=0;i<60;i++)p.undo();
  assert.equal(p.commands[0].amount,'52');
  for(let i=0;i<60;i++)p.redo();
  assert.equal(p.commands[0].amount,'100');
});
