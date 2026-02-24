// import Foundation

// @main
// struct Sonic {

//     static func main() {
//         do {
//             let currentDirectory: String = FileManager.default.currentDirectoryPath
//             let indexFile: String = currentDirectory + "/pages/index.html"
//             let indexContent = try String(contentsOfFile: indexFile, encoding: .utf8)
//             let result = resolve(indexContent, ancestors: [], componentsPath: currentDirectory + "/components")
//             print(result)
//         } catch let error {
//             print("🛑 ERROR: \(error.localizedDescription)")
//         }
//     }


//     static func resolve(_ html: String, ancestors: Set<String>, componentsPath: String) -> String {
//         let regexPattern = /\{%\s*(.+?)\s*%\}/  
//         let result = html.replacing(regexPattern) { match in 
//             let filename: String = String(match.output.1)
//             if ancestors.contains(filename) {
//                 return String(match.output.0)
//             } else {
//                 let componentFilePath: String =  componentsPath + "/" + filename
//                 do {
//                     let componentContent: String = try String(contentsOfFile: componentFilePath, encoding: .utf8)
//                     var newAncestors: Set<String> = ancestors
//                     newAncestors.insert(filename)
//                     return resolve(componentContent, ancestors: newAncestors, componentsPath: componentsPath)
//                 } catch {
//                     return String(match.output.0)
//                 }
//             }
//         }
//         return result
//     }

// }
