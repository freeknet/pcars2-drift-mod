// Empty on purpose. If a file with this name is here, the builder does not take ../paint/banner.js by itself, and windscreen-strip.js can hand the
// strip over with a little more distance to the glass. That is not done in this file, because the builder takes the files by name: the strip would
// come first and push the side and rear glass out of the mesh BODY into the next one. Coming last, it leaves the meshes as they were tested in the game.
'use strict';
module.exports = {};
