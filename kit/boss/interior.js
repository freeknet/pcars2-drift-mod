// Stand-in: a cabin of boxes. The cabin builder replaces this file.
// build gets { stance, detail } and gives parts with the slot INTERIOR in car space, metres. The steering wheel has the slot STEERINGWHEEL and is
// drawn flat round its axle, face to +z. build.js hangs it at STEERING. Dials with needles that move in the game: NOTES.md.
'use strict';
module.exports = { ...require('./plain').interior };
