---
title: Sometimes you just need a fake post on your site to play around in.
date: 2026-05-15
---

## Magic: the Gathering
 
<list spacing="xxs">
<row>
[[Lumra, Bellow of the Woods | BLB 342]]
{4}{G}{G}
</row>
<row>
[[Sword of Fire and Ice | SPG 62]]
{3}
</row>
<row>
[[Rottenmouth Viper | BLB 290]]
{5}{B}
</row>
<row>
[[Ruby Medallion | MH3 348]]
{2}
</row>
<row>
[[Swords to Plowshares | MB2 153]]
{2}
</row>
</list>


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

