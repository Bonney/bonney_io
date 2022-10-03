import SwiftUI
import SwiftAlgorithms

class OdometerReading {
    let vehicle: vehicle

    var value: Double
    var timestamp: Date
}

class Refill {
    let vehicle: Vehicle

    var timestamp: Date
    var pricePerGallon: Double
    var gallons: Double

    var totalCost: Double {
        pricePerGallon * gallons
    }
}

class Repair {
    let vehicle: Vehicle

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

    var odometerReadings: [OdometerReading]
    var refills: [Refill]
    var repairs: [Repair]

    var mileage: Double {
        if let mostRecentReading = odometerReadings
            .sorted(by: \.timestamp)
            .compacted() // Swift Algorithms, shorthand for .compactMap { $0 }
            .first
        {
            return mostRecentReading.value
        } else {
            return 0
        }
    }

    var lifetimeFuelCost: Double {
        refills
            .map { $0.totalCost }
            .reduce(0, +)
    }
}