// macOS Vision probe. Sample a local clip without sending frames anywhere.
import AVFoundation
import Vision
let asset = AVURLAsset(url: URL(fileURLWithPath: CommandLine.arguments[1]))
let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
generator.requestedTimeToleranceBefore = .zero
generator.requestedTimeToleranceAfter = .zero
for i in 0..<40 {
    let time = CMTime(value: Int64(i), timescale: 4)
    var actual = CMTime.zero
    let request = VNDetectHumanBodyPoseRequest()
    do {
        let image = try generator.copyCGImage(at: time, actualTime: &actual)
        try VNImageRequestHandler(cgImage: image).perform([request])
        for (index, person) in (request.results ?? []).enumerated() {
            for (key, p) in try person.recognizedPoints(.all) {
                print(actual.seconds, index, key.rawValue.rawValue, p.x, p.y, p.confidence)
            }
        }
    } catch { print("error", i, error) }
}
