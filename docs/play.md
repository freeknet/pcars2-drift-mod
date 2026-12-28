# Driving the drift cars

Installed? If not: [README](../README.md#install). Start the game with the desktop icon **PCARS2 Drift**.

## Before you drive

- **Quick Play → Private Testing**, no other cars. Clear weather, a fixed time of day.
- Car class **Drift**. It holds our eight cars and the two drift cars of the game itself.
- For the start: **MX-5 Drift Easy** or **RX-7 Drift**, on **Drift Yard**.
- Use the car's own garage setup. A setup you saved earlier can bring old values back.
- Know where your handbrake is. On a keyboard with the game's own layout it is the right Shift key, and you drive with the arrow keys. On a pad look it up in the control options.
- Changing the controller type in the menu overwrites your buttons. If you made your own layout, copy the file `default.controllersettings.v1.03.sav` first, and put it back with the game closed. It is in `Documents\Project CARS 2\savegame\<number>\project cars 2\profiles`.

### Settings that matter

| Setting | Set it to | Why |
|---|---|---|
| Speed Sensitivity (pad) | 95 | The cars are tuned for it. Lower gives more steering at speed, but the next line then helps less |
| Opposite Lock Assist (pad) | On | It steers against the slide with you |
| Traction Control | Anything | It is off in our cars either way, see below |
| Damage, tyre wear | Off, for practice | You can repeat the same corner with the same car |
| Steering ratio in the garage | Leave it, on a pad | It only works for a steering wheel |

On a pad or keyboard you do not get full steering at speed. At 70 km/h it is a bit more than a third of the lock, and it grows as the slide grows. That is on purpose ([handling.md](handling.md)).

## First lesson: Drift Yard

A parking lot of 640 x 420 m. You stand in front of the white START line. On this map the car looks to the right.

![Drift Yard from above](../maps/Drift_Yard-top.png)

| Name on the ground | Where, seen from the start | What it is |
|---|---|---|
| START, 50, 100 | Straight ahead | Start line between two green cones, then marks at 50 and 100 m |
| SWEEP | Ahead, after the 100 mark | A long left-hander, half a circle, 70 m radius. Green cones inside, red cones outside, 24 m between them |
| BOX | On the right. The lane begins a little behind you | A lane of green cones, 100 m long and 8 m wide, then a striped box of 40 x 36 m |
| DONUT | Behind you | Three pairs of yellow rings: small, middle, large |
| SLALOM | Behind you, on the right | Eleven cones in a row, 18 m apart |
| EIGHT | Behind you, on the left | Two circles that touch, a green cone group in the middle of each |

The dashed circle in the middle of the lot is just empty space. Use it for your first tries: there is nothing to hit. Cones fall over and do no harm. **The wall round the lot is solid, also at full speed.**

### 1. Donuts, to feel the throttle

1. Drive to the largest ring at DONUT. Go slowly, first gear.
2. Full steering to one side, then full throttle.
3. The rear comes round. In the RX-7 this took 1.3 seconds from walking pace, at about 10 km/h.
4. Now play with the throttle. Less, and the car grips. More, and it turns faster. Try to stay between the two rings.

### 2. Handbrake turn, in the BOX

1. Drive down the lane between the green cones, second gear, 60 to 70 km/h.
2. At the white line steer fully to one side and pull the handbrake.
3. Let go after about a third of a second. Steer the other way.
4. Stop inside the striped box, sideways. Do it to the left and to the right.

If you hold the handbrake longer, the car goes on turning until it looks backwards.

### 3. Hold a slide

1. Go back to the empty middle. 60 to 70 km/h, second gear, turn in, short handbrake.
2. As the rear comes out, steer into the slide and give throttle. About half is a good start in the MX-5 (calculated, not measured).
3. The angle grows: less throttle. The car straightens: more throttle, and sooner next time.
4. Look where you want to go, not at the bonnet.

### 4. The SWEEP

1. From the start line drive past the 100 mark in second or third.
2. Move to the left, so that you enter between the green and the red cones.
3. Handbrake at the first cones, then hold the slide round the bend. The dashed yellow line is the middle of the lane.
4. First try to get to the half of the bend, then all the way round.

After that: the EIGHT, where you change direction in the middle.

The distances come from the map file and the times from our test driver. Nobody has gone through this lesson as a pupil yet.

## Second place: Drift Lot

Smaller, with everything close together. You start 60 m before the green START gate. The course is also on the map in `tracks/Drift_Lot.svg`.

1. **Handbrake turn:** drive through START at about 60 km/h, second gear. Pull the handbrake and turn left round the green TURN post. Leave through the gate for 90 degrees, later through the one for 180.
2. **Long corner:** go straight on at START and follow the left-hander. Nose near the inner cones, tail near the outer ones. The lane is 9 m wide.
3. **Donuts:** one cone with rings at 12 and 18 m. Stay between them.
4. **Figure of eight:** two posts, 34 m apart. **Slalom:** seven cones, 18 m apart.

**The grandstand and the parked trucks are only pictures. You drive right into them.** The row of cones marked EDGE shows where the grandstand begins. Stay on your side of it: behind the grandstand there is a solid wall.

## Then the two courses

- **Drift Silverstone** starts 50 m before START. A fast right-hander that gets tighter, then a left-hander. After FINISH turn round on the old runway on the left and go again. Two posts inside the big bend are for donuts. The course comes back past itself, so drive alone.
- **Drift Long Beach** also starts 50 m before START. Right at turn 9, left at turn 10, then the hairpin to the right. There are walls. After FINISH follow the circuit round. We have not driven the hairpin and the finish ourselves yet.

The game's own tracks work with these cars too. Players and writers often name Brno, Sakitto, Mojave and Oschersleben for drifting.

## Which car next?

Measured in the game with a script that works the driving keys, so every run is the same. Times start when the handbrake or the throttle goes on.

| | Handbrake from | Rear wheels locked | 30 degrees | 60 degrees | Full throttle and steering: 15 / 45 degrees |
|---|---|---|---|---|---|
| Easy MX-5 | 60 km/h | 0.34 s | 0.78 s | 1.09 s | 1.06 s / never |
| RX-7 | 65 km/h | 0.35 to 0.37 s | 0.81 s | 1.11 s | 0.62 / 1.26 s |
| F40 | 70 km/h | 0.26 to 0.29 s | 0.70 s | 0.99 s | 0.57 / 1.09 s |
| BMW 1M | 70 km/h | 0.26 s | 0.69 s | 0.95 s | 0.60 / 1.39 s |

The handbrake was held the whole time in these runs. From standstill to 60 km/h the F40 needs 2.84 s and the RX-7 2.98 s. All numbers: [game-results.md](game-results.md).

- **RX-7:** the script held a slide of about 15 to 25 degrees for 9 seconds, until the test ended.
- **F40:** 4.75 seconds at about 20 degrees. Then the engine changed to second gear, the slide grew, the script lifted, and the car went straight again.
- **Easy MX-5:** 2.7 to 3.9 seconds. The automatic gearbox stayed in first up to 8,290 rpm, although the engine is strongest at 5,500. It now changes up earlier. Fix built, retest pending. Until then, change gear yourself. <!-- RETEST: MX-5 gearbox -->
- **BMW, Escort, Mustang, R34:** near full steering the front wheels could snap round, and the car stopped dead or jumped on open tarmac. Seen in the BMW and the Escort, calculated for the other two. Once the BMW went from 112 to 0 km/h in a moment. Fix built, retest pending.
  <!-- RETEST -->
- **GT-86 and R34** ask for the most careful throttle foot (calculated).

A script is not a person. How a car feels in your hands, only you can say.

## In the garage

Try one slider at a time, on the same corner. No restart needed.

| Slider | What to try |
|---|---|
| Handbrake force | Down if the rear swings too far on a short tap. Up if the wheels do not lock |
| Front anti-roll bar | Stiffer if you spin when turning in. Softer if the nose pushes wide |
| Rear anti-roll bar | Stiffer lets the rear go sooner. Softer calms it |
| Rear toe-in | Less if the car goes straight again too soon. The Escort and the Mustang have a solid rear axle and no such slider |
| Tyre compound | Medium instead of hard, if the F40 grips and then snaps |
| Boost (F40) | Leave it at 75 percent. At 100 it makes about 810 hp instead of 695 |

You found a value you like? Make it permanent, or let the tool find one: [tuning.md](tuning.md).

## Traction control

It is **off** in all our cars, also when the game's own setting is High. In the stock drift cars High cuts the throttle in every slide.

To have it back:

- **For good, like in a normal car:** `node tools/tune.js <car> set traction-control on`, for example with `f40`. Then `node tools/tune.js f40 build`, close the game and run `install.cmd` again. `off` takes it out.
- **A little, in the garage:** the slider **Traction Control** all the way to the left. It only limits wheelspin above about 85 km/h.

The game's setting must then be on Low or High. The game also has a key that switches traction control while you drive (K in some layouts, see your controls).

## Good to know

- To start again: pause, restart. The car is back at its place. The Enter key puts it back on the road near where it stands.
- Drift Yard has no small map on the screen. Its tyre marks are faint. Night, rain and the replay are not tested there.
- Quit the game before you lock the PC or let the screen sleep. The one crash we saw came 13 seconds after the PC was unlocked.

Problems with the window: [window.md](window.md). What works and what is open: [STATUS.md](STATUS.md).
