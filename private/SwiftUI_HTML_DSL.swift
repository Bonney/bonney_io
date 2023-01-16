//
// Reference: good syntax HTML/Swift DSL
// https://github.com/BinaryBirds/swift-html
//

import Swift

protocol Tag {
    let class: String
    func render() -> String
}

struct Div: Tag {
    let class: String
    @resultBuilder let content: () -> Tag

    func render() -> String {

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
