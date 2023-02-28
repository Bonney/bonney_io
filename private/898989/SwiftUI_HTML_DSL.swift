//
// Reference: good syntax HTML/Swift DSL
// https://github.com/BinaryBirds/swift-html
//

import Swift

struct Tag {
    let class: String
    func render() -> String
}

struct Div: Tag {
    let class: String...
    let content: () -> Tag

    init(class classes: String..., @resultBuilder content: () -> Tag) {
        self.class = classes.joined()
        self.content = content()
    }   

    func render() -> String {
        let children = content.render()
        let output = """
        <div class="\(self.class)">
            \(children)
        </div>
        """
        return output
    }
}

struct Paragraph: Tag {
    let class: String
    @resultBuilder let content() -> String
}

// usage:

Div(class: "mx-auto") {
    Paragraph(class: "text-md") {
        "This is a P tag."
    }

    // even better, variadic(?) parameters of a `class` type:
    Paragraph(class: [.px12, .mxAuto, .textMd]) {
        "This is medium text, with 12 x-padding, and automatic x margins."
    }

}
