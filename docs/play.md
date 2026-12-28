# Driving the drift cars

Installed? If not: [README](../README.md#install). Start the game with the desktop icon **PCARS2 Drift**.

## Before you drive

- **Quick Play → Private Testing**, no other cars. Clear weather, a fixed time of day.
- Car class **Drift**. It holds our nine cars and the two drift cars of the game itself.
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

A parking lot of 640 x 420 m. You stand in front of a white line. Behind it lie a checkered band and the word START. On this map the car looks to the right.

![Drift Yard from above](../maps/Drift_Yard-top.png)

| Name | Where | What it is |
|---|---|---|
| START and FINISH | In front of you | One line for both: white, with a checkered band, green cones on the left and red ones on the right. Then 170 m straight to a gate in the same colours |
| Bends 1 to 7 | Follow the white arrows. A yellow number on the ground names the next bend | **Seven Swings**, a closed lap of 937 m. Each bend hands the car over to the next one, which goes the other way |
| DONUT | West of the lap | Two painted circles |
| SKID PAD | West of the lap | Open tarmac with one large circle |

**Green cones are the inside:** the nose goes close to them. **The striped yellow field opposite them is for the tail**, at the same moment. **Red cones are the outer edge:** stay away from them. Cones fall over and do no harm. **The wall round the lot is solid, also at full speed.**

### 1. Donuts, to feel the throttle

1. Drive to the circles at DONUT. Go slowly, first gear.
2. Full steering to one side, then full throttle.
3. The rear comes round, after about 1.3 seconds in the RX-7 and the BMW.
4. Now play with the throttle. Less, and the car grips. More, and it turns faster. Try to stay on the circle.

### 2. Handbrake turn, on the SKID PAD

1. Drive towards the big circle, second gear, 60 to 70 km/h.
2. Steer fully to one side and pull the handbrake.
3. Let go after about a third of a second and steer the other way.
4. Stop inside the circle, sideways. Do it to the left and to the right.

If you hold the handbrake longer, the car goes on turning until it looks backwards.

### 3. Hold a slide

1. Still on the SKID PAD. 60 to 70 km/h, second gear, turn in, short handbrake.
2. As the rear comes out, steer into the slide and give throttle. About half is a good start in the MX-5 (calculated, not measured).
3. The angle grows: less throttle. The car straightens: more throttle, and sooner next time.
4. Look where you want to go, not at the bonnet.

### 4. The lap, one bend after the other

1. Drive one slow lap without sliding, to learn the way.
2. **Bend 1** is the easiest: a long left-hander with 50 m radius. Handbrake at its beginning, at 70 to 80 km/h, then hold the slide: nose at the green cones, tail in the yellow field.
3. Stay in grip for the other bends. Next lap add bend 2, then bend 3. Bend 3 is the slowest, 50 to 60 km/h.
4. Then link them: let the car swing from one bend straight into the slide of the next.
5. **The lap ends where it began.** Coming out of bend 7 you drive over the word FINISH, and 16 m later over the white line with the checkered band. The next lap begins there at once. To stop, brake on the long straight behind it.

Our script needs about 45 seconds for a lap and is sideways for half of it, without touching a cone. To watch it: [own-map.md](own-map.md#driving-a-lap-by-itself).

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

The game's own tracks work with these cars too. Popular ones for drifting are Brno, Sakitto, Mojave and Oschersleben.

## Which car next?

We measured all eight in the game, with a script that works the driving keys. With the handbrake held, every one of them is at 60 degrees after about one second. The differences come after that:

| | Full throttle and full steering: 45 degrees after | Held a slide for |
|---|---|---|
| **Easy MX-5** | 3.5 s | 4 s |
| **RX-7** | 1.3 s | 9 s, to the end of the test |
| **BMW 1M** | 1.4 s | 9 s, to the end |
| **Escort** | 1.5 s | 9 s, to the end |
| **Mustang 66** | 1.6 s | 9 s, to the end |
| **GT-86** | 1.1 s | 7 s, to the end |
| **R34** | 1.4 s | 6 s |
| **F40** | 1.1 to 1.8 s | nearly 5 s |

- **Start with the easy MX-5.** Full throttle brings it round slowly, so you have time to react. Its automatic gearbox can stay in first while the wheels spin. If the slide dies, change up yourself.
- **Next: the RX-7, the BMW, the Escort or the Mustang.** They stay sideways without much fuss. The Escort does it at the lowest speed.
- **GT-86 and R34** ask for the most careful throttle foot (calculated).
- **F40:** easy to get sideways. Be ready when it changes from first to second in a slide: the angle grows.

In the MX-5, and probably in the F40, the slide ended because the script lifted, not because of the car. All numbers: [game-results.md](game-results.md).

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

**To have it back:** close the game and double-click `traction-control.cmd` in the `_DriftMod` folder. Choose 1 for on. It takes about half a minute and changes all nine cars. Choose 2 to switch it off again.

Then the aid works as strongly as the game's own setting says (Options, Driving Aids: Low or High). Not driven yet with our cars. The game also has a key that switches traction control while you drive (K in some layouts, see your controls).

Two other ways:

- **A little, in the garage:** the slider **Traction Control** all the way to the left. It only limits wheelspin above about 85 km/h.
- **One car alone, for good:** `tools/tune.js`, see [tuning.md](tuning.md).

## Good to know

- To start again: pause, restart. The car is back at its place. The Enter key puts it back on the road near where it stands.
- Drift Yard has no small map on the screen. Its tyre marks are faint. Night and the replay are not tested there.
- Quit the game before you lock the PC or let the screen sleep. The one crash we saw came 13 seconds after the PC was unlocked.

Problems with the window: [window.md](window.md). What works and what is open: [STATUS.md](STATUS.md).
