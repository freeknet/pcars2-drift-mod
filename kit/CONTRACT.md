# Kit part contract
Units metres. x left(+)/right(-), y up, z backwards (nose at negative z). These axes are left-handed, so "clockwise" is ambiguous: order indices so that cross(b-a, c-a), computed as plain numbers, points along the outward normal. tools/mesh.js converts to the winding the game wants.
A part module `kit/f40/parts/<name>.js` exports `build({ stance, detail })` and returns an array of parts:
{ name: 'FLARE_LR', parent: 'body' | 'wheel_LF' | 'wheel_RF' | 'wheel_LR' | 'wheel_RR',
  material: 'paint' | 'carbon' | 'plastic' | 'metal' | 'rim' | 'tyre' | 'tread' | 'glow',
  positions: [x,y,z,...], normals: [x,y,z,...], uvs: [u,v,...], indices: [a,b,c,...] }
- parent 'body': positions in car space. Wheel parents: positions relative to the wheel centre, spin axis = x.
- detail: 'near' or 'far'. One material per part. At most 65535 vertices per part. Split vertices at hard edges so normals are right.
- `stance` is kit/f40/stance.json: { front:{centreX,y,z,width,radius,rimRadius}, rear:{...}, maxSteerDeg, bump, droop }.
`tools/render.js` draws contract parts to PNG: render(parts, { eye, target, width, height, fov, file, colours, wireHull }).
