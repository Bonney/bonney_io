---
title: Sometimes you just need a fake post on your site to play around in.
date: 2026-05-15
---

## Shapes

All basic shapes can be expressed by the various limitations on it's height, width, and corner radii. I'm going to express this using Swift, because that's what I know.

```swift
struct Shape {
    let aspectRatio: Double?
    let cornerRadiusRatio: Double
}

func Square() -> Shape {
    return Shape(aspectRatio: 1.0, cornerRadiusRatio: 0.0)
}

func Circle() -> Shape {
    return Shape(aspectRatio: 1.0, cornerRadiusRatio: 0.5)
}

func Capsule() -> Shape {
    return Shape(aspectRatio: nil, cornerRadiusRatio: 0.5)
}

func Rectangle(cornerRadiusRatio: Double = 0.0) -> Shape {
    return Shape(aspectRatio: nil, cornerRadiusRatio: cornerRadiusRatio)
}
```

## Magic: the Gathering

Lets see if the Magic: the Gathering stuff is working. What if I type {4}{G}{G}, does that render? What about this link to [[Lumra, Bellow of the Woods | BLB 342]]?

## More fun with lists 

<list spacing="xxs">
<row>
[[Lumra, Bellow of the Woods | BLB 342]]
{4}{G}{G}
</row>
<row>
[[Bristly Bill, Spine Sower]]
{1}{G}
</row>
<row>
[[Mossborn Hydra]]
{2}{G}
</row>
<row>
[[Sword of Fire and Ice | SPG 62]]
{3}
</row>
<row>
[[Force of Negation | TLE 13]]
{1}{U}{U}
</row>
<row>
[[Rottenmouth Viper | BLB 290]]
{5}{B}
</row>
</list>

