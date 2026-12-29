// The looks, by name. One clip may change single numbers: grade: ['day', { exposure: 1.1 }].
// Light is counted in linear values, colours after the curve run from 0 to 1.
//   exposure    light in front of everything
//   warm        gain for red, green, blue in linear light: the colour of the light
//   fill        lifts dark parts that still hold a drawing, black stays black
//   contrast    slope around mid grey (0.4)       knee, white   where the shoulder begins, and the brightest a picture gets
//   lift        colour of black: never quite zero, a little cool       cool, sun   added in the shadows and in the highlights
//   sat         colour overall       dense   strong colours lose light instead of glowing, like dye in film
//   green, sky  how far leaf green goes to olive, and cyan sky to a quiet blue
//   halo        red glow close around bright spots (light that comes back from the film base)       bloom   wide soft glow       from   brightness where both begin
//   fringe      colours apart at the edges, in pictures points at the corner       corner   darker corners       grain
window.Grades = {
  clean: { exposure: 1, warm: [1, 1, 1], fill: 0, contrast: 1, knee: 0.86, white: 0.985, lift: [0.008, 0.009, 0.011], cool: [0, 0, 0], sun: [0, 0, 0], sat: 1, dense: 0, green: 0, sky: 0, halo: 0.05, bloom: 0.03, from: 0.8, fringe: 0, corner: 0.08, grain: 0.008 },
  day: { exposure: 1.1, warm: [1.07, 1, 0.925], fill: 0.5, contrast: 1.12, knee: 0.7, white: 0.97, lift: [0.012, 0.016, 0.023], cool: [-0.012, 0.003, 0.02], sun: [0.028, 0.004, -0.03], sat: 0.95, dense: 0.3, green: 0.55, sky: 0.4, halo: 0.34, bloom: 0.13, from: 0.62, fringe: 1.1, corner: 0.16, grain: 0.012 },
  dusk: { exposure: 1.1, warm: [1.13, 0.985, 0.86], fill: 0.4, contrast: 1.14, knee: 0.68, white: 0.955, lift: [0.014, 0.016, 0.027], cool: [-0.014, -0.002, 0.034], sun: [0.045, 0.004, -0.045], sat: 0.95, dense: 0.22, green: 0.6, sky: 0.45, halo: 0.45, bloom: 0.2, from: 0.55, fringe: 1.2, corner: 0.2, grain: 0.014 },
  night: { exposure: 1.3, warm: [1.04, 1, 0.97], fill: 0.5, contrast: 1.03, knee: 0.66, white: 0.96, lift: [0.012, 0.016, 0.026], cool: [-0.01, 0.003, 0.022], sun: [0.028, 0.006, -0.022], sat: 0.9, dense: 0.16, green: 0.4, sky: 0.2, halo: 0.7, bloom: 0.34, from: 0.5, fringe: 1.2, corner: 0.2, grain: 0.016 },
};
