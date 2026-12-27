// Local token boundaries and grammatical roles only. The application reads
// every label back from the source string, never from a completion.
import Foundation
import NaturalLanguage

struct Token: Encodable {
    let start: Int
    let end: Int
    let kind: String
}

let lines = try JSONDecoder().decode([String].self, from: FileHandle.standardInput.readDataToEndOfFile())
let tagger = NLTagger(tagSchemes: [.lexicalClass])
let result = lines.map { text -> [Token] in
    tagger.string = text
    tagger.setLanguage(.english, range: text.startIndex..<text.endIndex)
    var tokens: [Token] = []
    tagger.enumerateTags(in: text.startIndex..<text.endIndex, unit: .word,
                          scheme: .lexicalClass, options: [.omitWhitespace]) { tag, range in
        tokens.append(Token(start: range.lowerBound.utf16Offset(in: text),
                            end: range.upperBound.utf16Offset(in: text),
                            kind: tag?.rawValue ?? ""))
        return true
    }
    return tokens
}
FileHandle.standardOutput.write(try JSONEncoder().encode(result))
