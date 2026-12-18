use std::io::Cursor;

use image::codecs::jpeg::{JpegEncoder, PixelDensity};
use image::codecs::png::PngEncoder;
use image::imageops;
use image::{
    DynamicImage, ExtendedColorType, ImageDecoder, ImageEncoder, ImageReader, RgbaImage,
};
use image_webp::{ColorType as WebpColorType, EncoderParams, WebPEncoder};

const MAX_PIXELS: u64 = 40_000_000;
const PREFERRED_QUALITY: u8 = 90;
const MINIMUM_QUALITY: u8 = 1;
const MAXIMUM_QUALITY: u8 = 100;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ProcessError {
    UnrecognizedImage(String),
    InvalidCrop,
    InvalidSize,
    UnknownTransform(String),
    UnknownFormat(String),
    Encode(String),
    TooLarge,
}

impl std::fmt::Display for ProcessError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ProcessError::UnrecognizedImage(reason) => {
                write!(formatter, "Could not read this image. {reason}")
            }
            ProcessError::InvalidCrop => write!(
                formatter,
                "The crop rectangle does not fit inside the image."
            ),
            ProcessError::InvalidSize => {
                write!(formatter, "Width and height must be at least 1 pixel.")
            }
            ProcessError::UnknownTransform(name) => {
                write!(formatter, "Unknown transform \"{name}\".")
            }
            ProcessError::UnknownFormat(name) => {
                write!(formatter, "Unknown output format \"{name}\".")
            }
            ProcessError::Encode(reason) => write!(formatter, "Could not encode the image. {reason}"),
            ProcessError::TooLarge => write!(
                formatter,
                "This image is too large to process in the browser."
            ),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum OutputFormat {
    Jpeg,
    Png,
    Webp,
}

impl OutputFormat {
    pub fn parse(name: &str) -> Result<Self, ProcessError> {
        match name {
            "jpeg" | "jpg" => Ok(Self::Jpeg),
            "png" => Ok(Self::Png),
            "webp" => Ok(Self::Webp),
            other => Err(ProcessError::UnknownFormat(other.to_string())),
        }
    }

    pub fn mime_type(self) -> &'static str {
        match self {
            Self::Jpeg => "image/jpeg",
            Self::Png => "image/png",
            Self::Webp => "image/webp",
        }
    }
}

#[derive(Debug, Clone)]
pub struct ExportOptions {
    pub transforms: String,
    pub crop_x: u32,
    pub crop_y: u32,
    pub crop_width: u32,
    pub crop_height: u32,
    pub target_width: u32,
    pub target_height: u32,
    pub brightness: f32,
    pub contrast: f32,
    pub grayscale: bool,
    pub background_red: u8,
    pub background_green: u8,
    pub background_blue: u8,
    pub output_format: OutputFormat,
    /// `None` means "no file size limit".
    pub max_bytes: Option<u64>,
    pub dots_per_inch: u16,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ExportResult {
    pub bytes: Vec<u8>,
    pub width: u32,
    pub height: u32,
    pub quality_used: u8,
    pub within_target: bool,
    pub mime_type: String,
    pub message: String,
}

#[derive(Debug, Clone)]
pub struct WorkspacePreview {
    pub bytes: Vec<u8>,
    pub mime_type: String,
    pub width: u32,
    pub height: u32,
    pub original_width: u32,
    pub original_height: u32,
}

pub fn prepare_workspace(input: &[u8], transforms: &str) -> Result<WorkspacePreview, ProcessError> {
    let original = decode_oriented_rgba(input)?;
    let original_width = original.width();
    let original_height = original.height();
    let transformed = apply_transforms(original, transforms)?;
    let has_transparency = image_has_transparency(&transformed);
    let (bytes, mime_type) = if has_transparency {
        (encode_png(&transformed)?, "image/png".to_string())
    } else {
        let rgb = flatten_on_background(&transformed, 255, 255, 255);
        (
            encode_jpeg(&rgb, PREFERRED_QUALITY, None)?,
            "image/jpeg".to_string(),
        )
    };

    Ok(WorkspacePreview {
        bytes,
        mime_type,
        width: transformed.width(),
        height: transformed.height(),
        original_width,
        original_height,
    })
}

pub fn export_image(input: &[u8], options: &ExportOptions) -> Result<ExportResult, ProcessError> {
    if options.target_width == 0 || options.target_height == 0 {
        return Err(ProcessError::InvalidSize);
    }

    let decoded = decode_oriented_rgba(input)?;
    let transformed = apply_transforms(decoded, &options.transforms)?;
    let cropped = crop_image(
        &transformed,
        options.crop_x,
        options.crop_y,
        options.crop_width,
        options.crop_height,
    )?;
    let resized = resize_exact(&cropped, options.target_width, options.target_height);
    let adjusted = apply_adjustments(
        &resized,
        options.brightness,
        options.contrast,
        options.grayscale,
    );

    let (bytes, quality_used, within_target) = match options.output_format {
        OutputFormat::Jpeg => {
            let flattened = flatten_on_background(
                &adjusted,
                options.background_red,
                options.background_green,
                options.background_blue,
            );
            let density = if options.dots_per_inch > 0 {
                Some(options.dots_per_inch)
            } else {
                None
            };
            encode_lossy_within_target(options.max_bytes, |quality| {
                encode_jpeg(&flattened, quality, density)
            })?
        }
        OutputFormat::Webp => {
            let opaque = !image_has_transparency(&adjusted);
            encode_lossy_within_target(options.max_bytes, |quality| {
                encode_webp(&adjusted, quality, opaque)
            })?
        }
        OutputFormat::Png => {
            let bytes = encode_png(&adjusted)?;
            let within_target = options
                .max_bytes
                .map(|limit| (bytes.len() as u64) <= limit)
                .unwrap_or(true);
            (bytes, 0, within_target)
        }
    };

    let message = output_message(
        options.output_format,
        options.max_bytes,
        bytes.len(),
        quality_used,
        within_target,
    );

    Ok(ExportResult {
        width: options.target_width,
        height: options.target_height,
        quality_used,
        within_target,
        mime_type: options.output_format.mime_type().to_string(),
        message,
        bytes,
    })
}

fn decode_oriented_rgba(bytes: &[u8]) -> Result<RgbaImage, ProcessError> {
    let reader = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|error| ProcessError::UnrecognizedImage(error.to_string()))?;
    let mut decoder = reader
        .into_decoder()
        .map_err(|error| ProcessError::UnrecognizedImage(error.to_string()))?;
    let orientation = decoder.orientation().unwrap_or(image::metadata::Orientation::NoTransforms);
    let mut image = DynamicImage::from_decoder(decoder)
        .map_err(|error| ProcessError::UnrecognizedImage(error.to_string()))?;
    image.apply_orientation(orientation);
    let pixel_count = image.width() as u64 * image.height() as u64;
    if image.width() == 0 || image.height() == 0 || pixel_count > MAX_PIXELS {
        return Err(ProcessError::TooLarge);
    }
    Ok(image.to_rgba8())
}

fn apply_transforms(mut image: RgbaImage, transforms: &str) -> Result<RgbaImage, ProcessError> {
    if transforms.trim().is_empty() {
        return Ok(image);
    }
    for step in transforms.split(',') {
        let name = step.trim();
        if name.is_empty() {
            continue;
        }
        image = match name {
            "rotate-cw" => imageops::rotate90(&image),
            "rotate-ccw" => imageops::rotate270(&image),
            "flip-horizontal" => imageops::flip_horizontal(&image),
            "flip-vertical" => imageops::flip_vertical(&image),
            other => return Err(ProcessError::UnknownTransform(other.to_string())),
        };
    }
    Ok(image)
}

fn crop_image(
    image: &RgbaImage,
    crop_x: u32,
    crop_y: u32,
    crop_width: u32,
    crop_height: u32,
) -> Result<RgbaImage, ProcessError> {
    if crop_width == 0 || crop_height == 0 {
        return Err(ProcessError::InvalidCrop);
    }
    let crop_right = crop_x.checked_add(crop_width).ok_or(ProcessError::InvalidCrop)?;
    let crop_bottom = crop_y.checked_add(crop_height).ok_or(ProcessError::InvalidCrop)?;
    if crop_right > image.width() || crop_bottom > image.height() {
        return Err(ProcessError::InvalidCrop);
    }
    Ok(imageops::crop_imm(image, crop_x, crop_y, crop_width, crop_height).to_image())
}

fn resize_exact(image: &RgbaImage, target_width: u32, target_height: u32) -> RgbaImage {
    if image.width() == target_width && image.height() == target_height {
        return image.clone();
    }
    imageops::resize(image, target_width, target_height, imageops::FilterType::Lanczos3)
}

fn apply_adjustments(
    image: &RgbaImage,
    brightness: f32,
    contrast: f32,
    grayscale: bool,
) -> RgbaImage {
    let brightness = brightness.clamp(-100.0, 100.0);
    let contrast = contrast.clamp(-100.0, 100.0);
    let contrast_factor = (contrast + 100.0) / 100.0;
    let brightness_offset = brightness / 100.0 * 255.0;
    let adjustments_are_neutral = brightness.abs() < f32::EPSILON && contrast.abs() < f32::EPSILON;

    let mut output = if adjustments_are_neutral {
        image.clone()
    } else {
        let mut adjusted = image.clone();
        for pixel in adjusted.pixels_mut() {
            pixel.0[0] = adjust_channel(pixel.0[0], contrast_factor, brightness_offset);
            pixel.0[1] = adjust_channel(pixel.0[1], contrast_factor, brightness_offset);
            pixel.0[2] = adjust_channel(pixel.0[2], contrast_factor, brightness_offset);
        }
        adjusted
    };

    if grayscale {
        for pixel in output.pixels_mut() {
            let luminance = (0.299 * pixel.0[0] as f32
                + 0.587 * pixel.0[1] as f32
                + 0.114 * pixel.0[2] as f32)
                .round()
                .clamp(0.0, 255.0) as u8;
            pixel.0[0] = luminance;
            pixel.0[1] = luminance;
            pixel.0[2] = luminance;
        }
    }

    output
}

fn adjust_channel(value: u8, contrast_factor: f32, brightness_offset: f32) -> u8 {
    let centered = value as f32 - 128.0;
    (centered * contrast_factor + 128.0 + brightness_offset)
        .round()
        .clamp(0.0, 255.0) as u8
}

fn image_has_transparency(image: &RgbaImage) -> bool {
    image.pixels().any(|pixel| pixel.0[3] != 255)
}

fn flatten_on_background(image: &RgbaImage, red: u8, green: u8, blue: u8) -> image::RgbImage {
    let mut flattened = image::RgbImage::new(image.width(), image.height());
    for (source, destination) in image.pixels().zip(flattened.pixels_mut()) {
        let alpha = source.0[3] as f32 / 255.0;
        destination.0 = [
            blend_channel(source.0[0], red, alpha),
            blend_channel(source.0[1], green, alpha),
            blend_channel(source.0[2], blue, alpha),
        ];
    }
    flattened
}

fn blend_channel(source: u8, background: u8, alpha: f32) -> u8 {
    (source as f32 * alpha + background as f32 * (1.0 - alpha))
        .round()
        .clamp(0.0, 255.0) as u8
}

fn encode_lossy_within_target<EncodeAtQuality>(
    max_bytes: Option<u64>,
    encode_at_quality: EncodeAtQuality,
) -> Result<(Vec<u8>, u8, bool), ProcessError>
where
    EncodeAtQuality: Fn(u8) -> Result<Vec<u8>, ProcessError>,
{
    let Some(limit) = max_bytes else {
        let bytes = encode_at_quality(PREFERRED_QUALITY)?;
        return Ok((bytes, PREFERRED_QUALITY, true));
    };

    let highest = encode_at_quality(MAXIMUM_QUALITY)?;
    if highest.len() as u64 <= limit {
        return Ok((highest, MAXIMUM_QUALITY, true));
    }

    // Highest quality whose encoded size is still under the limit.
    let mut low_quality = MINIMUM_QUALITY;
    let mut high_quality = MAXIMUM_QUALITY - 1;
    let mut best_bytes: Option<Vec<u8>> = None;
    let mut best_quality = MINIMUM_QUALITY;

    while low_quality <= high_quality {
        let quality = low_quality + (high_quality - low_quality) / 2;
        let encoded = encode_at_quality(quality)?;
        if encoded.len() as u64 <= limit {
            best_bytes = Some(encoded);
            best_quality = quality;
            low_quality = quality.saturating_add(1);
        } else if quality == MINIMUM_QUALITY {
            break;
        } else {
            high_quality = quality - 1;
        }
    }

    if let Some(bytes) = best_bytes {
        Ok((bytes, best_quality, true))
    } else {
        let smallest = encode_at_quality(MINIMUM_QUALITY)?;
        Ok((smallest, MINIMUM_QUALITY, false))
    }
}

fn encode_jpeg(
    image: &image::RgbImage,
    quality: u8,
    dots_per_inch: Option<u16>,
) -> Result<Vec<u8>, ProcessError> {
    let mut bytes = Vec::new();
    let mut encoder = JpegEncoder::new_with_quality(&mut bytes, quality.clamp(1, 100));
    if let Some(dots_per_inch) = dots_per_inch {
        encoder.set_pixel_density(PixelDensity::dpi(dots_per_inch));
    }
    encoder
        .write_image(
            image.as_raw(),
            image.width(),
            image.height(),
            ExtendedColorType::Rgb8,
        )
        .map_err(|error| ProcessError::Encode(error.to_string()))?;
    Ok(bytes)
}

fn encode_png(image: &RgbaImage) -> Result<Vec<u8>, ProcessError> {
    let mut bytes = Vec::new();
    PngEncoder::new(&mut bytes)
        .write_image(
            image.as_raw(),
            image.width(),
            image.height(),
            ExtendedColorType::Rgba8,
        )
        .map_err(|error| ProcessError::Encode(error.to_string()))?;
    Ok(bytes)
}

fn encode_webp(image: &RgbaImage, quality: u8, opaque: bool) -> Result<Vec<u8>, ProcessError> {
    let mut bytes = Cursor::new(Vec::new());
    let mut encoder = WebPEncoder::new(&mut bytes);
    let mut params = EncoderParams::default();
    params.use_lossy = true;
    params.lossy_quality = quality.clamp(1, 100);
    encoder.set_params(params);
    if opaque {
        let rgb = flatten_on_background(image, 0, 0, 0);
        encoder
            .encode(
                rgb.as_raw(),
                image.width(),
                image.height(),
                WebpColorType::Rgb8,
            )
            .map_err(|error| ProcessError::Encode(error.to_string()))?;
    } else {
        encoder
            .encode(
                image.as_raw(),
                image.width(),
                image.height(),
                WebpColorType::Rgba8,
            )
            .map_err(|error| ProcessError::Encode(error.to_string()))?;
    }
    Ok(bytes.into_inner())
}

fn output_message(
    format: OutputFormat,
    max_bytes: Option<u64>,
    file_size: usize,
    quality_used: u8,
    within_target: bool,
) -> String {
    let Some(limit) = max_bytes else {
        return String::new();
    };
    let limit_label = format_kilobytes(limit as usize);
    let size_label = format_kilobytes(file_size);

    if format == OutputFormat::Png {
        if within_target {
            return format!("PNG is lossless. This file is {size_label}, within {limit_label}.");
        }
        return format!(
            "PNG is lossless, so the quality cannot be reduced. This file is {size_label}, which is above the {limit_label} target. Choose JPEG or WebP to compress it, or raise the target size."
        );
    }

    let format_name = match format {
        OutputFormat::Jpeg => "JPEG",
        OutputFormat::Webp => "WebP",
        OutputFormat::Png => "PNG",
    };

    if within_target {
        format!("{format_name} quality {quality_used} fits in {size_label}, under the {limit_label} target.")
    } else {
        format!(
            "At the lowest {format_name} quality the file is still {size_label}, above the {limit_label} target. Reduce the pixel size or raise the target."
        )
    }
}

fn format_kilobytes(bytes: usize) -> String {
    format!("{:.1} KB", bytes as f64 / 1024.0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{Rgba, Rgb, RgbImage};

    fn solid_rgba(width: u32, height: u32, color: [u8; 4]) -> RgbaImage {
        RgbaImage::from_pixel(width, height, Rgba(color))
    }

    fn encode_png_image(image: &RgbaImage) -> Vec<u8> {
        encode_png(image).unwrap()
    }

    fn sample_options(format: OutputFormat) -> ExportOptions {
        ExportOptions {
            transforms: String::new(),
            crop_x: 0,
            crop_y: 0,
            crop_width: 4,
            crop_height: 4,
            target_width: 4,
            target_height: 4,
            brightness: 0.0,
            contrast: 0.0,
            grayscale: false,
            background_red: 255,
            background_green: 255,
            background_blue: 255,
            output_format: format,
            max_bytes: None,
            dots_per_inch: 200,
        }
    }

    fn noisy_rgb(width: u32, height: u32) -> RgbImage {
        let mut image = RgbImage::new(width, height);
        let mut state = 0x1234_5678u32;
        for (x, y, pixel) in image.enumerate_pixels_mut() {
            state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            *pixel = Rgb([
                (state >> 16) as u8,
                ((x * 255) / width.max(1)) as u8,
                ((y * 255) / height.max(1)) as u8,
            ]);
        }
        image
    }

    #[test]
    fn crops_the_selected_pixels() {
        let mut image = solid_rgba(4, 3, [0, 0, 0, 255]);
        image.put_pixel(1, 1, Rgba([10, 20, 30, 255]));
        image.put_pixel(2, 1, Rgba([40, 50, 60, 255]));
        let bytes = encode_png_image(&image);
        let mut options = sample_options(OutputFormat::Png);
        options.crop_x = 1;
        options.crop_y = 1;
        options.crop_width = 2;
        options.crop_height = 1;
        options.target_width = 2;
        options.target_height = 1;

        let exported = export_image(&bytes, &options).unwrap();
        let decoded = decode_oriented_rgba(&exported.bytes).unwrap();
        assert_eq!(decoded.dimensions(), (2, 1));
        assert_eq!(decoded.get_pixel(0, 0).0, [10, 20, 30, 255]);
        assert_eq!(decoded.get_pixel(1, 0).0, [40, 50, 60, 255]);
    }

    #[test]
    fn rejects_a_crop_outside_the_image() {
        let bytes = encode_png_image(&solid_rgba(4, 4, [1, 2, 3, 255]));
        let mut options = sample_options(OutputFormat::Png);
        options.crop_x = 3;
        options.crop_width = 2;
        assert_eq!(export_image(&bytes, &options).unwrap_err(), ProcessError::InvalidCrop);
    }

    #[test]
    fn rotates_clockwise_and_counter_clockwise() {
        let mut image = solid_rgba(2, 2, [0, 0, 0, 255]);
        image.put_pixel(0, 0, Rgba([255, 0, 0, 255]));
        image.put_pixel(1, 0, Rgba([0, 255, 0, 255]));
        image.put_pixel(0, 1, Rgba([0, 0, 255, 255]));
        image.put_pixel(1, 1, Rgba([255, 255, 255, 255]));
        let bytes = encode_png_image(&image);

        let mut clockwise = sample_options(OutputFormat::Png);
        clockwise.crop_width = 2;
        clockwise.crop_height = 2;
        clockwise.target_width = 2;
        clockwise.target_height = 2;
        clockwise.transforms = "rotate-cw".to_string();
        let turned = export_image(&bytes, &clockwise).unwrap();
        let decoded = decode_oriented_rgba(&turned.bytes).unwrap();
        assert_eq!(decoded.dimensions(), (2, 2));
        // 90° clockwise: top-left red moves to top-right.
        assert_eq!(decoded.get_pixel(1, 0).0, [255, 0, 0, 255]);
        assert_eq!(decoded.get_pixel(0, 0).0, [0, 0, 255, 255]);
        assert_eq!(decoded.get_pixel(1, 1).0, [0, 255, 0, 255]);

        let mut counter = sample_options(OutputFormat::Png);
        counter.crop_width = 2;
        counter.crop_height = 2;
        counter.target_width = 2;
        counter.target_height = 2;
        counter.transforms = "rotate-ccw".to_string();
        let turned_back = export_image(&bytes, &counter).unwrap();
        let decoded_back = decode_oriented_rgba(&turned_back.bytes).unwrap();
        assert_eq!(decoded_back.get_pixel(0, 1).0, [255, 0, 0, 255]);
    }

    #[test]
    fn flips_horizontal_and_vertical() {
        let mut image = solid_rgba(2, 2, [0, 0, 0, 255]);
        image.put_pixel(0, 0, Rgba([9, 0, 0, 255]));
        let bytes = encode_png_image(&image);

        let mut horizontal = sample_options(OutputFormat::Png);
        horizontal.crop_width = 2;
        horizontal.crop_height = 2;
        horizontal.target_width = 2;
        horizontal.target_height = 2;
        horizontal.transforms = "flip-horizontal".to_string();
        let flipped = decode_oriented_rgba(&export_image(&bytes, &horizontal).unwrap().bytes).unwrap();
        assert_eq!(flipped.get_pixel(1, 0).0, [9, 0, 0, 255]);

        let mut vertical = sample_options(OutputFormat::Png);
        vertical.crop_width = 2;
        vertical.crop_height = 2;
        vertical.target_width = 2;
        vertical.target_height = 2;
        vertical.transforms = "flip-vertical".to_string();
        let flipped = decode_oriented_rgba(&export_image(&bytes, &vertical).unwrap().bytes).unwrap();
        assert_eq!(flipped.get_pixel(0, 1).0, [9, 0, 0, 255]);
    }

    #[test]
    fn applies_transforms_in_order_before_the_crop() {
        let mut image = solid_rgba(3, 2, [0, 0, 0, 255]);
        image.put_pixel(2, 0, Rgba([7, 8, 9, 255]));
        let bytes = encode_png_image(&image);
        let mut options = sample_options(OutputFormat::Png);
        options.transforms = "flip-horizontal,rotate-cw".to_string();
        // After flip horizontal the marked pixel is at (0, 0) of a 3×2 image.
        // After rotate clockwise it is at (1, 0) of a 2×3 image.
        options.crop_x = 1;
        options.crop_y = 0;
        options.crop_width = 1;
        options.crop_height = 1;
        options.target_width = 1;
        options.target_height = 1;
        let decoded = decode_oriented_rgba(&export_image(&bytes, &options).unwrap().bytes).unwrap();
        assert_eq!(decoded.get_pixel(0, 0).0, [7, 8, 9, 255]);
    }

    #[test]
    fn resizes_to_the_exact_target_dimensions() {
        let bytes = encode_png_image(&solid_rgba(8, 8, [20, 40, 60, 255]));
        let mut options = sample_options(OutputFormat::Png);
        options.crop_width = 8;
        options.crop_height = 8;
        options.target_width = 20;
        options.target_height = 11;
        let exported = export_image(&bytes, &options).unwrap();
        assert_eq!((exported.width, exported.height), (20, 11));
        let decoded = decode_oriented_rgba(&exported.bytes).unwrap();
        assert_eq!(decoded.dimensions(), (20, 11));
        let center = decoded.get_pixel(10, 5).0;
        assert_eq!(center, [20, 40, 60, 255]);
    }

    #[test]
    fn brightness_contrast_and_grayscale_change_pixels() {
        let bytes = encode_png_image(&solid_rgba(2, 2, [100, 40, 20, 255]));
        let mut options = sample_options(OutputFormat::Png);
        options.crop_width = 2;
        options.crop_height = 2;
        options.target_width = 2;
        options.target_height = 2;
        options.brightness = 20.0;
        options.contrast = 0.0;
        let brighter = decode_oriented_rgba(&export_image(&bytes, &options).unwrap().bytes).unwrap();
        let expected = adjust_channel(100, 1.0, 20.0 / 100.0 * 255.0);
        assert_eq!(brighter.get_pixel(0, 0).0[0], expected);
        assert!(brighter.get_pixel(0, 0).0[0] > 100);

        options.brightness = 0.0;
        options.contrast = 100.0;
        options.grayscale = true;
        let adjusted = decode_oriented_rgba(&export_image(&bytes, &options).unwrap().bytes).unwrap();
        let pixel = adjusted.get_pixel(0, 0).0;
        assert_eq!(pixel[0], pixel[1]);
        assert_eq!(pixel[1], pixel[2]);
        assert_eq!(pixel[3], 255);
    }

    #[test]
    fn jpeg_background_fill_replaces_transparency() {
        let bytes = encode_png_image(&solid_rgba(2, 2, [0, 0, 0, 0]));
        let mut options = sample_options(OutputFormat::Jpeg);
        options.crop_width = 2;
        options.crop_height = 2;
        options.target_width = 2;
        options.target_height = 2;
        options.background_red = 10;
        options.background_green = 20;
        options.background_blue = 30;
        let exported = export_image(&bytes, &options).unwrap();
        assert_eq!(exported.mime_type, "image/jpeg");
        let decoded = decode_oriented_rgba(&exported.bytes).unwrap();
        let pixel = decoded.get_pixel(0, 0).0;
        assert!((pixel[0] as i16 - 10).abs() <= 2);
        assert!((pixel[1] as i16 - 20).abs() <= 2);
        assert!((pixel[2] as i16 - 30).abs() <= 2);
    }

    #[test]
    fn png_keeps_transparency_and_explains_a_missed_size_target() {
        let bytes = encode_png_image(&solid_rgba(32, 32, [255, 0, 0, 128]));
        let mut options = sample_options(OutputFormat::Png);
        options.crop_width = 32;
        options.crop_height = 32;
        options.target_width = 32;
        options.target_height = 32;
        options.max_bytes = Some(50);
        let exported = export_image(&bytes, &options).unwrap();
        assert!(!exported.within_target);
        assert!(exported.bytes.len() > 50);
        assert!(exported.message.contains("lossless"));
        let decoded = decode_oriented_rgba(&exported.bytes).unwrap();
        assert_eq!(decoded.get_pixel(0, 0).0[3], 128);
    }

    #[test]
    fn jpeg_binary_search_picks_the_highest_quality_under_the_limit() {
        let source = noisy_rgb(180, 140);
        let mut encoded_source = Vec::new();
        PngEncoder::new(&mut encoded_source)
            .write_image(
                {
                    let mut rgba = RgbaImage::new(source.width(), source.height());
                    for (pixel, rgb) in rgba.pixels_mut().zip(source.pixels()) {
                        *pixel = Rgba([rgb.0[0], rgb.0[1], rgb.0[2], 255]);
                    }
                    rgba
                }
                .as_raw(),
                source.width(),
                source.height(),
                ExtendedColorType::Rgba8,
            )
            .unwrap();

        let high_quality = encode_jpeg(&source, 95, None).unwrap();
        let low_quality = encode_jpeg(&source, 8, None).unwrap();
        assert!(
            high_quality.len() > low_quality.len() + 100,
            "expected quality to change file size, high {} low {}",
            high_quality.len(),
            low_quality.len()
        );
        let limit = ((high_quality.len() + low_quality.len()) / 2) as u64;

        let mut options = sample_options(OutputFormat::Jpeg);
        options.crop_width = source.width();
        options.crop_height = source.height();
        options.target_width = source.width();
        options.target_height = source.height();
        options.max_bytes = Some(limit);
        let exported = export_image(&encoded_source, &options).unwrap();
        assert!(exported.within_target);
        assert!(exported.bytes.len() as u64 <= limit);
        assert!(exported.quality_used < 100);

        let next_quality = encode_jpeg(&source, exported.quality_used + 1, None).unwrap();
        assert!(
            next_quality.len() as u64 > limit,
            "quality {} fits in {} bytes but quality {} also fits in {} (limit {limit})",
            exported.quality_used,
            exported.bytes.len(),
            exported.quality_used + 1,
            next_quality.len()
        );
        assert!(exported.message.contains("JPEG"));
    }

    #[test]
    fn jpeg_reports_when_minimum_quality_still_exceeds_the_target() {
        let source = noisy_rgb(160, 120);
        let smallest = encode_jpeg(&source, 1, None).unwrap();
        let mut rgba = RgbaImage::new(source.width(), source.height());
        for (pixel, rgb) in rgba.pixels_mut().zip(source.pixels()) {
            *pixel = Rgba([rgb.0[0], rgb.0[1], rgb.0[2], 255]);
        }
        let bytes = encode_png_image(&rgba);
        let mut options = sample_options(OutputFormat::Jpeg);
        options.crop_width = source.width();
        options.crop_height = source.height();
        options.target_width = source.width();
        options.target_height = source.height();
        options.max_bytes = Some(32);
        let exported = export_image(&bytes, &options).unwrap();
        assert!(!exported.within_target);
        assert_eq!(exported.quality_used, 1);
        assert!(exported.bytes.len() > 32);
        assert!(exported.bytes.len() + 64 >= smallest.len());
        assert!(exported.message.contains("lowest"));
    }

    #[test]
    fn webp_binary_search_stays_under_the_target_size() {
        let image = {
            let source = noisy_rgb(120, 90);
            let mut rgba = RgbaImage::new(source.width(), source.height());
            for (pixel, rgb) in rgba.pixels_mut().zip(source.pixels()) {
                *pixel = Rgba([rgb.0[0], rgb.0[1], rgb.0[2], 255]);
            }
            rgba
        };
        let high_quality = encode_webp(&image, 95, true).unwrap();
        let low_quality = encode_webp(&image, 10, true).unwrap();
        assert!(high_quality.len() > low_quality.len());
        let limit = ((high_quality.len() + low_quality.len()) / 2) as u64;
        let bytes = encode_png_image(&image);
        let mut options = sample_options(OutputFormat::Webp);
        options.crop_width = image.width();
        options.crop_height = image.height();
        options.target_width = image.width();
        options.target_height = image.height();
        options.max_bytes = Some(limit);
        let exported = export_image(&bytes, &options).unwrap();
        assert_eq!(exported.mime_type, "image/webp");
        assert!(exported.within_target, "{}", exported.message);
        assert!(exported.bytes.len() as u64 <= limit);
        let decoded = decode_oriented_rgba(&exported.bytes).unwrap();
        assert_eq!(decoded.dimensions(), (image.width(), image.height()));
    }

    #[test]
    fn unlimited_jpeg_uses_the_preferred_quality() {
        let bytes = encode_png_image(&solid_rgba(8, 8, [80, 90, 100, 255]));
        let mut options = sample_options(OutputFormat::Jpeg);
        options.crop_width = 8;
        options.crop_height = 8;
        options.target_width = 8;
        options.target_height = 8;
        options.max_bytes = None;
        let exported = export_image(&bytes, &options).unwrap();
        assert!(exported.within_target);
        assert_eq!(exported.quality_used, PREFERRED_QUALITY);
        assert!(exported.message.is_empty());
    }

    #[test]
    fn prepare_workspace_reports_original_and_transformed_sizes() {
        let bytes = encode_png_image(&solid_rgba(6, 4, [1, 2, 3, 255]));
        let preview = prepare_workspace(&bytes, "rotate-cw").unwrap();
        assert_eq!((preview.original_width, preview.original_height), (6, 4));
        assert_eq!((preview.width, preview.height), (4, 6));
        assert_eq!(preview.mime_type, "image/jpeg");
        let decoded = decode_oriented_rgba(&preview.bytes).unwrap();
        assert_eq!(decoded.dimensions(), (4, 6));
    }

    #[test]
    fn rejects_unknown_bytes_and_zero_output_size() {
        assert!(matches!(
            export_image(b"not-an-image", &sample_options(OutputFormat::Png)),
            Err(ProcessError::UnrecognizedImage(_))
        ));
        let bytes = encode_png_image(&solid_rgba(2, 2, [1, 1, 1, 255]));
        let mut options = sample_options(OutputFormat::Png);
        options.target_width = 0;
        assert_eq!(export_image(&bytes, &options).unwrap_err(), ProcessError::InvalidSize);
    }
}
