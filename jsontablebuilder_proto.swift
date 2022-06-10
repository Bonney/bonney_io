import Swift
import SwiftUI

// Takes in JSON as input (as seen below), and allows us to edit it as a Swift struct.
//
// {
//     "name": "Pegasmon X",
//     "stage": "adult",
//     "imgName": "Pegasmon_X_Adult",
//     "families": [
//         "beast"
//     ],
//     "attributes": [
//         "holy", "air"
//     ]
// },
//          ||
//          ||
//        \ || /
//         \||/
//          \/ 
//
// MBMonsterSpecies("Pegasmon X", stage: MBMonsterStage.child, imgName: "Pegasmon_X_Adult", families: [MBMonsterFamily.beast], attributes: [MBMonsterAttribute.holy, .air])
//

struct JSONTableViewerRow: View {
    @State private var singleModelJSONString: String = ""
    @State private var model: MBMonsterSpecies = MBMonsterSpecies.blank()

    init(jsonString: String) {
        self.singleModelJSONString = jsonString
    }

    var body: some View {
        LazyHStack {
            ForEach(MBMonsterAttribute.allCases) { attribute in
                Button(attribute.name) {
                    handlePress(for: attribute)
                }
                .buttonStyle(model.attributes.contains(attribute) ? .borderedProminent : .bordered)
            }
        }
    }

    func transformJSONtoModel() {
        // generate a model from json
        if let data = singleModelJSONString.data(using: .utf8) {
            do {
                model = try JSONDecoder().decode(MBMonsterSpecies.self, from: data)
            } catch {
                print(error)
            }
        }
    }

    func transformModelToJSON() {
        singleModelJSONString = model.prettyJSON
    }

    func handlePress(for attribute: MBMonsterAttribute) {
        if attributes.contains(attribute) {
            attributes.removeAll { $0 == attribute }
        } else {
            attributes.append(attribute)
        }
    }

}