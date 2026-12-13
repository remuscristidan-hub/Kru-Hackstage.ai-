// usage: swift text.swift out.png "text" font.ttf size fgHex bgHex(or none) bgAlpha padX padY radius [accentHex]
// accentHex colours the last character (the red dot of the kru. wordmark).
import Foundation
import CoreGraphics
import CoreText
import ImageIO
import UniformTypeIdentifiers

let a = CommandLine.arguments
func col(_ h: String, _ alpha: CGFloat = 1) -> CGColor {
    var v: UInt64 = 0; Scanner(string: h).scanHexInt64(&v)
    return CGColor(srgbRed: CGFloat((v >> 16) & 255) / 255, green: CGFloat((v >> 8) & 255) / 255,
                   blue: CGFloat(v & 255) / 255, alpha: alpha)
}
let (out, text, fontPath, size) = (a[1], a[2], a[3], CGFloat(Double(a[4])!))
let fg = col(a[5]); let bgHex = a[6]; let bgA = CGFloat(Double(a[7])!)
let (padX, padY, radius) = (CGFloat(Double(a[8])!), CGFloat(Double(a[9])!), CGFloat(Double(a[10])!))
let descs = CTFontManagerCreateFontDescriptorsFromURL(URL(fileURLWithPath: fontPath) as CFURL) as! [CTFontDescriptor]
let font = CTFontCreateWithFontDescriptor(descs[0], size, nil)
let s = NSMutableAttributedString(string: text, attributes: [
    NSAttributedString.Key(kCTFontAttributeName as String): font,
    NSAttributedString.Key(kCTForegroundColorAttributeName as String): fg])
if a.count > 11 {
    s.addAttribute(NSAttributedString.Key(kCTForegroundColorAttributeName as String), value: col(a[11]),
                   range: NSRange(location: (text as NSString).length - 1, length: 1))
}
let line = CTLineCreateWithAttributedString(s)
let b = CTLineGetImageBounds(line, nil)
var asc: CGFloat = 0, desc: CGFloat = 0, lead: CGFloat = 0
let tw = CGFloat(CTLineGetTypographicBounds(line, &asc, &desc, &lead))
let capH = CTFontGetCapHeight(font)
let w = Int(ceil(tw + 2 * padX)), h = Int(ceil(capH + 2 * padY + desc * 0.0))
let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                    space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
if bgHex != "none" {
    ctx.setFillColor(col(bgHex, bgA))
    ctx.addPath(CGPath(roundedRect: CGRect(x: 0, y: 0, width: w, height: h), cornerWidth: radius, cornerHeight: radius, transform: nil))
    ctx.fillPath()
}
_ = b
ctx.textPosition = CGPoint(x: padX, y: padY)   // baseline sits padY above the bottom; caps fill to the top pad
CTLineDraw(line, ctx)
let img = ctx.makeImage()!
let dst = CGImageDestinationCreateWithURL(URL(fileURLWithPath: out) as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dst, img, nil); CGImageDestinationFinalize(dst)
print(out, w, h)
