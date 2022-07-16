import SwiftUI

class Refill {
    var timestamp: Date
    var pricePerGallon: Double
    var gallons: Double

    var totalCost: Double {
        pricePerGallon * gallons
    }
}

class Repair {
    var startDate: Date
    var completionDate: Date
    var cost: Double
    var notes: String
}

class Vehicle {
    var make: String
    var model: String
    var year: Int
    var plateNumber: String
    var mileage: Int

    var refills: [Refill]
    var repairs: [Repair]
}