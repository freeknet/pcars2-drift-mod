# Project CARS 2 Drift

Fifteen drift cars, four places to throw them around, and handling made for long slides, also on a gamepad.
A private mod for Project CARS 2 on Windows. Single player, offline, and one double-click takes it out again.

![Project CARS 2 Drift](docs/images/hero.jpg)

[Cars](#the-cars) · [Tracks](#the-tracks) · [Install](#install) · [Play](#play) · [Drive](#how-to-drift-these-cars) · [Tune](#tune) · [Uninstall](#uninstall) · [Trouble](#if-something-goes-wrong)

## The cars

All of them are rear-wheel drive with a locked rear axle, a lot of steering angle and a strong handbrake. In the game they are in the class **Drift**.

| | Car | What it is like |
|---|---|---|
| <img src="docs/images/car-mx5.jpg" width="300" alt="Mazda MX-5 Drift Easy"> | **Mazda MX-5 Drift Easy**<br>380 hp, 1,310 kg | **Start here.** Made for learning: the power fades when the wheels spin too fast, so a slide does not run away from you. Full throttle brings it round slowly, so you have time to think. |
| <img src="docs/images/car-rx7.jpg" width="300" alt="Mazda RX-7 FD3S Drift"> | **Mazda RX-7 FD3S**<br>450 hp, 1,180 kg | The whole body is our own, from the bonnet to the seats. Once it is sideways, it stays there. |
| <img src="docs/images/car-f40.jpg" width="300" alt="Ferrari F40 Widebody Drift"> | **Ferrari F40 Widebody**<br>695 hp, 1,160 kg | The wild one. Our own wide body, big wing, gold wheels, and seven liveries whose stripes run on over the wide body. The engine is in the middle, so it comes round fast. |
| <img src="docs/images/car-delorean.jpg" width="300" alt="DeLorean Part III time machine"> | **DeLorean DMC-12 Time Machine**<br>about 570 hp, 1,290 kg | The 1955 drive-in car from Back to the Future Part III, with the hood box, red wheels, whitewall tyres, Mr. Fusion and a full cockpit. [Model and photo references](kit/delorean/PARTS.md) |
| <img src="cars/Drift_Supra/menu.png" width="300" alt="Tidebreaker, a petrol blue Toyota Supra"> | **Tidebreaker, Toyota Supra RZ**<br>540 hp, 1,510 kg | Our own street car: petrol blue with copper and bone waves, our own body kit, wheels, cabin and engine sound. A straight six with one big turbo. [How it is made](kit/street/README.md) |
| <img src="cars/Drift_Eclipse/menu.png" width="300" alt="Static, a dark plum Mitsubishi Eclipse"> | **Static, Mitsubishi Eclipse GS**<br>342 hp, 1,290 kg | Our own street car too: dark plum with a broken signal in mint and pink, lamps like an equalizer, our own body kit, wheels, cabin and engine sound. A buzzing turbo four, with rear drive for drifting. [How it is made](kit/street/README.md) |
| <img src="cars/Drift_Orange/menu.png" width="300" alt="An orange Toyota Supra with a silver figure on the side"> | **Orange Supra, Toyota Supra RZ**<br>540 hp, 1,510 kg | The orange street Supra, first built by Codex: silver figure and green flames on the sides, blue seats, a tall double wing. Drives and sounds like Tidebreaker. [How it is made](kit/film/README.md) |
| <img src="cars/Drift_Green/menu.png" width="300" alt="A green Mitsubishi Eclipse with blue tears on the side"> | **Green Eclipse, Mitsubishi Eclipse GS**<br>342 hp, 1,290 kg | The green street Eclipse, also begun by Codex: blue tears, dark bonnet, roof scoop, a green cage inside. Drives and sounds like Static. [How it is made](kit/film/README.md) |
| <img src="docs/images/car-boss427.jpg" width="300" alt="A green widebody 1970 Ford Mustang, sideways in tyre smoke"> | **Ford Mustang Boss 427**<br>626 hp, 1,480 kg | A 1970 fastback after a photo the owner sent: olive green, wide steel arches, black carbon bonnet, side pipes, deep black wheels. Everything you see is our own, from the grille to the wooden steering wheel. Big V8, four gears, and it loves to stay sideways. [How it is made](kit/boss/NOTES.md) |
| <img src="docs/images/car-ram3500.jpg" width="300" alt="A black lowered RAM 3500 dually with two chrome stacks, sideways in tyre smoke"> | **RAM 3500 Compound Cummins**<br>1,036 hp, 3,000 kg | A black 2019 dually with extended cab and long bed, 15 cm lower than stock. Two turbos blow one into the other and look out of the bonnet, two stacks stand in the bed. All of it is our own, with a diesel sound of its own that ends at 4,000 rpm. Three tonnes, and it still holds a slide for a whole lap. [How it is made](kit/ram/NOTES.md) |
| <img src="docs/images/car-ram2026.jpg" width="300" alt="A dark grey RAM 3500 dually with chrome grille and chrome tow mirrors, drawn by our own renderer"> | **RAM 3500 HO Dually**<br>850 hp, 3,300 kg | The 2026 truck: crew cab, long bed, split lamps, chrome grille and polished 17 inch wheels, in dark grey metallic. No stacks, one 5 inch pipe behind the right rear wheel. Brown leather, a wide cluster with moving needles and a tall screen inside. The picture is a drawing, not from the game. [How it is made](kit/ram/NOTES.md#the-2026-dually) |
| <img src="docs/images/car-bmw1m.jpg" width="300" alt="BMW 1M Drift"> | **BMW 1M**<br>644 hp, 1,555 kg | The heaviest car here, with a lot of turbo torque. It holds a long slide without fuss. |
| <img src="docs/images/car-gt86.jpg" width="300" alt="Toyota GT-86 Rocket Bunny Drift"> | **Toyota GT-86 Rocket Bunny**<br>714 hp, 1,373 kg | The most power of them all, and most of it high up. It wants a careful right foot. |
| <img src="docs/images/car-r34.jpg" width="300" alt="Nissan Skyline R34 Drift"> | **Nissan Skyline R34**<br>703 hp, 1,455 kg (estimate) | Four-wheel drive taken out. The strongest push of all in third gear. |
| <img src="docs/images/car-escort.jpg" width="300" alt="Ford Escort Mk1 Drift"> | **Ford Escort Mk1**<br>283 hp, 850 kg | Tiny, light, narrow tyres, four gears. It slides at low speed with little power, and keeps sliding. |
| <img src="docs/images/car-mustang66.jpg" width="300" alt="Ford Mustang 1966 Drift"> | **Ford Mustang 1966 Fastback**<br>459 hp, 1,397 kg | Big V8, long car, old tyres, four gears. Made for long, slow slides. |

**What the mod changes:** a script drove the game's own BMW 1M and then ours, with the same keys. Handbrake and full steering: the game's car never got sideways. Ours was at 60 degrees after one second. In the next test it held a slide for 9 seconds, until the test was over.

Power is worked out from the engine files, weight comes from the physics files. The game's menu can show slightly different numbers. The RX-7, DeLorean, Supra and Eclipse have no crash damage. The pop-up lights of the RX-7 are always up.

## The tracks

| | Track | What to do there |
|---|---|---|
| <img src="docs/images/track-yard.jpg" width="300" alt="Drift Yard"> | **Drift Yard** | **Best place to learn.** Our own map: an empty parking lot of 640 x 420 m. On it is **Seven Swings**, a closed cone course of 937 m with seven linked bends, plus painted circles for donuts and an open skid pad. Around it is a solid wall. |
| <img src="docs/images/track-lot.jpg" width="300" alt="Drift Lot"> | **Drift Lot** | The open tarmac behind the grandstand at Zhuhai. Smaller, with a handbrake turn, a long corner, donuts, an eight and a slalom. |
| <img src="docs/images/track-silverstone.jpg" width="300" alt="Drift Silverstone"> | **Drift Silverstone** | Becketts on the old Silverstone. Fast, wide and flat, with no barrier near the road. |
| <img src="docs/images/track-long-beach.jpg" width="300" alt="Drift Long Beach"> | **Drift Long Beach** | Turns 9 to 11 of the street circuit, between walls, with a tight hairpin at the end. For later. |

## Install

You need Project CARS 2 on the PC, without other mods, and 12 GB of free space.

1. On this page: green button **Code**, **Download ZIP**. Right-click the ZIP file, **Extract All**.
2. **Close the game.** Double-click **setup.cmd** in the new folder.
3. It finds the game, builds the cars and tracks from its files, installs them and puts the icon **PCARS2 Drift** on the desktop. That takes about 20 minutes and needs nobody.

Step by step, and what to do if something is wrong: [docs/another-pc.md](docs/another-pc.md). Leave the folder `backup/` alone while the mod is installed, and stay offline. To take the mod out: `uninstall.cmd`. More: [docs/install.md](docs/install.md).

## Play

1. Start the game with the desktop icon **PCARS2 Drift**. It looks like full screen, but Alt+Tab works.
2. **Quick Play → Private Testing**.
3. Car: class **Drift**. Track: look under **D** for the four that start with "Drift".
4. The car stands in front of the first cones. Go.

## How to drift these cars

1. Drive straight at 60 to 70 km/h in second gear.
2. Turn in and **tap the handbrake, about a third of a second**. That is enough to lock the rear wheels.
3. Let go, steer the other way, and feed in the throttle. The spinning wheels keep the slide alive.
4. Too much angle: less throttle. Going straight again: more.

If you keep the handbrake pulled, the car is at 30 degrees after about 0.8 seconds and at 60 after about 1.

- **Gamepad:** in the game's control options set **Speed Sensitivity** to 95 and Opposite Lock Assist to on. The cars are tuned for that.
- **Keyboard:** the game's own layout uses the arrow keys, and the right Shift key for the handbrake.
- **Traction control is off in these cars**, whatever the game's menu says. To get it back, close the game and double-click `traction-control.cmd`. [More](docs/play.md#traction-control)

The first lesson, step by step, with a map: **[docs/play.md](docs/play.md)**

## Let the script drive

`tools/lap.js` drives a lap of Seven Swings by itself, sliding or clean, and saves the driving data. Then watch it in the replay, which the map films with cameras of its own. Good for a video. How: [docs/own-map.md](docs/own-map.md#driving-a-lap-by-itself).

## A better picture

ReShade adds contact shadows and sharper edges for driving, and ray traced light on the finished picture for photos and video. **Ctrl+F7** is the look for driving, **Ctrl+F8** the look for photos, **Ctrl+F9** turns it on and off. Putting it in and taking it out: [visuals/README.md](visuals/README.md).

## Tune

Say what is wrong. The tool changes one thing and tells you why. In PowerShell in the `_DriftMod` folder, as in step 5 above:

```powershell
node tools/tune.js r34 "spins on entry"    # one small change
node tools/tune.js r34 build               # build the car, then run install.cmd again
node tools/tune.js r34 undo                # did not help? one step back
node tools/tune.js r34 show                # all values, with what they do
```

All the things you can say: [docs/tuning.md](docs/tuning.md).

## Uninstall

Close the game and double-click `uninstall.cmd`. The original files come back, the mod files go, also smoke, light and ReShade. Your saved games stay as they are. `setup.cmd` puts everything back.

## If something goes wrong

| What you see | What to do |
|---|---|
| Black window after Alt+Tab | Start with the icon **PCARS2 Drift**. [Why](docs/window.md) |
| Cars or tracks are missing | Close the game, `install.cmd`, choice **5** shows what is installed. Then choice **3** again |
| The car stops dead or jumps on empty tarmac at full steering | This was a fault in the BMW, Escort, Mustang and R34, and it is fixed. You still have the older cars installed: close the game and run `install.cmd`, choice **3**, again |
| The slide dies in the MX-5 | The automatic gearbox can stay in first gear while the wheels spin. Change up yourself |
| The throttle cuts out in a slide | A saved garage setup can bring old values back. Load the car's own setup |
| You drive through a grandstand or a truck on Drift Lot | Normal there, they are only pictures. But a solid wall stands behind the grandstand. Stay on your side of the cones |
| The game crashed after the PC was locked or asleep | Quit the game before you lock the PC or let the screen sleep. It happened once, and the mod was probably not the cause |
| The game does not start | `uninstall.cmd`, then see if the normal game starts |

## More

[All pages](docs/README.md) · [What works and what is open](docs/STATUS.md) · [What we measured in the game](docs/game-results.md)

Thanks to [PCarsTools](https://github.com/Nenkai/PCarsTools) (MIT), which our archive reader follows.
