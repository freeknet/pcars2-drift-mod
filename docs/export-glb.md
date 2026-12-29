# Export a car to GLB

[export-glb.js](../tools/export-glb.js) writes one static GLB 2.0 model for
Blender or Unreal Engine. It reads the finished kit with Node.js 26.
The game and its archives are unnecessary.

From the mod folder, run one of these commands.

```
node tools/export-glb.js supra --check
node tools/export-glb.js rx7 --check
```

The tool reads `parts.json`, meshes and DDS pictures in `build/kit/<car>/`
and writes `build/export/<car>.glb`. Use `--kit <folder>` for another
finished kit and `--out <folder>` for another output folder.

Each LODA part gets a named node. The wheels turn about the centres in
the kit. The steering wheel uses the position and tilt from the preview.
The model is in metres, with Y up and the nose at negative Z.
The exporter mirrors X and reverses the triangles. The sheets already
start at the top left, so the UVs keep their original direction.

The GLB carries normals, tangents, vertex shade where used and embedded
PNGs up to 4096 pixels wide. The exporter estimates metal and roughness
from the kit's reflection and gloss sheets. It draws a tint for the glass
and uses plain rubber for the tread. The glow sheet gives steady light.

`--check` reads the file back and checks chunk sizes, alignment, counts,
limits, indices, finite values, unit normals and tangents, PNG headers
and car size. A fault gives exit code 1.

Only the exterior model is exported, including its cabin. The separate
cockpit view, blurred wheels, lamp flares, tyre animation and game
shaders are left out. Drawn with a separate small viewer that knows only the
GLB, both cars stand upright with paint, glass and readable lettering on both
sides. Import into Blender and Unreal is untested.
