# The jump at 88 mph

At 78 mph the first arcs crawl over the DeLorean. At 88 a light opens in front of the nose, the car throws a shadow back over the road, sparks fly, and two tracks of fire burn behind the rear wheels for three seconds. Slow down below 84 mph to do it again.

It is a ReShade effect. ReShade draws inside the game's picture and knows how far away every spot is, so arcs run behind and in front of the car and the fire stands on the road. It also works from the cockpit, the bonnet and the bumper, on any screen size, and stays with the car in a slide.

## Playing

Start the game with the desktop icon "PCARS2 Drift" and drive the DeLorean. Nothing else to do. Two things must be on, and both are:

- **ReShade** with the driving or the photo look. Ctrl+F9 switches all effects off and on, this one too.
- **Shared Memory** = "Project CARS 2" (Options, System). It tells us the speed.

No effect? Look into `build/fx/jump.log`. It says when the game was found and when 88 mph came.

There is one bright flash and one weaker one, never more, because fast flicker is bad for some people. `Strength` at the top of `TimeJump.fx`, or in the ReShade menu (Home), makes all of it weaker.

## How it works

| File | What it does |
|---|---|
| `jump.js` | Started by the icon, without a window. Starts the game, reads speed and slide angle from the shared memory, decides when to jump, ends with the game |
| `signal.js` | Carries the numbers into the effect |
| `TimeJump.fx` | Draws everything |
| `measure.js` | Finds out where the game's camera stands |
| `check.js` | Tests of `jump.js` and `signal.js` without the game |

**The signal.** An effect file cannot read the shared memory. But ReShade tells it which keys are down, and takes that from the messages of the game's window. So `signal.js` posts key codes that Windows keeps free and no keyboard sends (0x88 to 0x8E, 0x97 to 0x9F), one per bit: driving, jump, slide angle, how near 88 is, speed. Nothing is typed, and no driving key is touched. If the program dies, ReShade lets go of the keys after five seconds.

**The picture**, step by step:

1. *State.* Where is the road, and where is the car? Both are read from the depth. No car a few metres ahead means a camera in or on the car, and then the light opens beyond the bonnet.
2. *Air.* Half size. The flash lights up dust, and a rough shape of the car cuts dark shafts into it. The fire is a real volume over the two wheel tracks: the pattern lies still on the road, rushes past at the car's speed and is smeared like in a camera.
3. *Lightning.* 40 arcs of 40 pieces each: over the body, down the tail, to the road, and out of the light. Each lives for about a tenth of a second.
4. *Sparks.* 3,200 of them fly, fall, bounce and cool from white to red.
5. *Glare* in the lens, then all of it goes onto the picture as light. Road, car and walls are lit by flash, arcs and fire, with the shadow of the car.

It costs 0.8 ms per picture at 2560x1440 during a jump and 0.1 ms otherwise (RTX 4080, measured outside the game). In the game the picture rate stays at 144 during a jump.

Two things the game made necessary. In the bumper camera ReShade gives no usable depth, so the effect takes a flat road 61 cm below the camera. And beside the headlights a night road is pure black, which no light can brighten, so there it takes the grey of tarmac.

## Changing it

```
node tools/reshade.js effects                                          copies TimeJump.fx into the game folder
node --no-warnings --experimental-ffi kit/delorean/fx/jump.js --reload   loads it into the running game
node --no-warnings --experimental-ffi kit/delorean/fx/jump.js --try 20   one jump right now, slide angle 20 degrees, in any car, also standing still
node --no-warnings --experimental-ffi kit/delorean/fx/check.js           after a change of jump.js or signal.js
```

The camera numbers at the top of `TimeJump.fx` come from `measure.js`: 45 degrees from top to bottom, the chase camera 1.62 m above the road. It turns with the car in a slide, all but a third of the angle. It takes a picture of the depth in the running game, lays our own mesh of the car into it and works out lens and position. It needs `ffmpeg`. Do it again only if fire and wheels no longer meet.
