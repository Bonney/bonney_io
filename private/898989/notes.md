# Notes


## Basic Game Ideas
- Step-based leveling; see [leveling chart](leveling-chart.md) for details.
- Egg -> Fresh -> Training is a fixed path.
- Training -> Child maybe 1-2 paths
- Each Child has 2 or 3 possible evolution options, pseudo-randomly chosen at time of evolution.


```
import SwiftUI

struct MacOSRelease: Identifiable, Codable {
    var id: Int
    var name: String
    var description: String
    var logoImgURL: String
    var wallpaperImgURL: String
    var place: Place
}

struct Place: Identifiable, Codable {
    var id: Int
    var name: String
    var subtitle: String
    var description: String
    var latitude: Double
    var longitude: Double
    var imageURL: String
}

extension Place {
    static var example: Place {
        let string = """
{
    "id": 0,
    "name": "Acadia National Park",
    "subtitle": "Hancock County, Maine",
    "description": "Acadia National Park is an American national park located along the mid-section of the Maine coast, southwest of Bar Harbor. The park preserves about half of Mount Desert Island, part of the Isle au Haut, the tip of the Schoodic Peninsula, and portions of 16 smaller outlying islands. It protects the natural beauty of the rocky headlands, including the highest mountains along the Atlantic coast.",
    "latitude": 0.0,
    "longitude": 0.0,
    "imageURL": "https://images.unsplash.com/photo-1609697992606-4d6ec6d6178a?ixlib=rb-1.2.1&dl=trevor-hayes-nyLuIsGK87s-unsplash.jpg&w=1920&q=80&fm=jpg&crop=entropy&cs=tinysrgb"
}
"""
        return try! JSONDecoder().decode(Place.self, from: string.data(using: .utf8)!)
    }
}
```
