import Foundation

@main
struct Sonic {

    static func main() {
        do {
            let currentDirectory = FileManager.default.currentDirectoryPath
            let postsDirectory = currentDirectory + "/posts"
            let templatePath = currentDirectory + "/template.html"

            let templateContent = try String(contentsOfFile: templatePath, encoding: .utf8)
            let markdownFiles = discoverMarkdownFiles(in: postsDirectory)

            if markdownFiles.isEmpty {
                print("No markdown files found in \(postsDirectory)")
                return
            }

            var generated: [String] = []
            for mdFile in markdownFiles {
                let filename = URL(fileURLWithPath: mdFile).lastPathComponent
                let html = insertMarkdown(src: filename, into: templateContent)
                let outputPath = mdFile.replacingOccurrences(of: ".md", with: ".html")
                try html.write(toFile: outputPath, atomically: true, encoding: .utf8)
                generated.append(outputPath)
            }

            print("Generated \(generated.count) blog post page(s):")
            for path in generated {
                print("  \(path)")
            }
        } catch let error {
            print("ERROR: \(error.localizedDescription)")
        }
    }

    static func discoverMarkdownFiles(in directory: String) -> [String] {
        var files: [String] = []
        guard let enumerator = FileManager.default.enumerator(atPath: directory) else {
            return files
        }
        while let element = enumerator.nextObject() as? String {
            if element.hasSuffix(".md") {
                files.append(directory + "/" + element)
            }
        }
        return files
    }

    static func insertMarkdown(src: String, into template: String) -> String {
        return template.replacingOccurrences(
            of: "<md-block></md-block>",
            with: "<md-block src=\"\(src)\"></md-block>"
        )
    }

    static func resolve(_ html: String, ancestors: Set<String>, componentsPath: String) -> String {
        let regexPattern = /\{%\s*(.+?)\s*%\}/  
        let result = html.replacing(regexPattern) { match in 
            let filename: String = String(match.output.1)
            if ancestors.contains(filename) {
                return String(match.output.0)
            } else {
                let componentFilePath: String =  componentsPath + "/" + filename
                do {
                    let componentContent: String = try String(contentsOfFile: componentFilePath, encoding: .utf8)
                    var newAncestors: Set<String> = ancestors
                    newAncestors.insert(filename)
                    return resolve(componentContent, ancestors: newAncestors, componentsPath: componentsPath)
                } catch {
                    return String(match.output.0)
                }
            }
        }
        return result
    }

}
