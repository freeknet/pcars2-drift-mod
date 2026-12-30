# Boss 427: notes for everybody who builds a part

Technical base by the engineer. [SPEC.md](SPEC.md) is the build sheet. Marks: **[files]** read from the donor's files, **[calc]** worked out, **[guess]** only the game can show it.

## Build and look

```
node --no-warnings kit/boss/build.js --view front,rear --quick --out build/boss-ref/work/<you>      pictures
node --no-warnings kit/boss/build.js --view photo --quick                                            the owner's photo, camera from camera.json
node --no-warnings kit/boss/build.js --check                                                         triangles per level and module, turned faces, names
node --no-warnings kit/boss/build.js --mesh-only                                                     the kit into build/kit/boss
```

More: `--only body,wheels`, `--detail near|mid|far`, `--lit`, `--bare` (no glass), `--clay`, `--size 1600x900`, `--eye x,y,z --target x,y,z --angle 30`. A module that is missing or throws is named and replaced by [plain.js](plain.js).

