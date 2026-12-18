use wasm_bindgen::prelude::*;

use crate::process::{self, ExportOptions, OutputFormat};

#[wasm_bindgen(start)]
pub fn start() {
    console_error_panic_hook::set_once();
}

#[wasm_bindgen]
pub struct WorkspacePreview {
    bytes: Vec<u8>,
    mime_type: String,
    width: u32,
    height: u32,
    original_width: u32,
    original_height: u32,
}

#[wasm_bindgen]
impl WorkspacePreview {
    #[wasm_bindgen(getter)]
    pub fn bytes(&self) -> Vec<u8> {
        self.bytes.clone()
    }

    #[wasm_bindgen(getter, js_name = mimeType)]
    pub fn mime_type(&self) -> String {
        self.mime_type.clone()
    }

    #[wasm_bindgen(getter)]
    pub fn width(&self) -> u32 {
        self.width
    }

    #[wasm_bindgen(getter)]
    pub fn height(&self) -> u32 {
        self.height
    }

    #[wasm_bindgen(getter, js_name = originalWidth)]
    pub fn original_width(&self) -> u32 {
        self.original_width
    }

    #[wasm_bindgen(getter, js_name = originalHeight)]
    pub fn original_height(&self) -> u32 {
        self.original_height
    }
}

#[wasm_bindgen]
pub struct EncodedImage {
    bytes: Vec<u8>,
    width: u32,
    height: u32,
    quality_used: u8,
    within_target: bool,
    mime_type: String,
    message: String,
    file_size_bytes: u32,
}

#[wasm_bindgen]
impl EncodedImage {
    #[wasm_bindgen(getter)]
    pub fn bytes(&self) -> Vec<u8> {
        self.bytes.clone()
    }

    #[wasm_bindgen(getter)]
    pub fn width(&self) -> u32 {
        self.width
    }

    #[wasm_bindgen(getter)]
    pub fn height(&self) -> u32 {
        self.height
    }

    #[wasm_bindgen(getter, js_name = qualityUsed)]
    pub fn quality_used(&self) -> u8 {
        self.quality_used
    }

    #[wasm_bindgen(getter, js_name = withinTarget)]
    pub fn within_target(&self) -> bool {
        self.within_target
    }

    #[wasm_bindgen(getter, js_name = mimeType)]
    pub fn mime_type(&self) -> String {
        self.mime_type.clone()
    }

    #[wasm_bindgen(getter)]
    pub fn message(&self) -> String {
        self.message.clone()
    }

    #[wasm_bindgen(getter, js_name = fileSizeBytes)]
    pub fn file_size_bytes(&self) -> u32 {
        self.file_size_bytes
    }
}

#[wasm_bindgen(js_name = prepareWorkspace)]
pub fn prepare_workspace(image_bytes: &[u8], transforms: &str) -> Result<WorkspacePreview, JsValue> {
    let preview = process::prepare_workspace(image_bytes, transforms).map_err(to_js_error)?;
    Ok(WorkspacePreview {
        bytes: preview.bytes,
        mime_type: preview.mime_type,
        width: preview.width,
        height: preview.height,
        original_width: preview.original_width,
        original_height: preview.original_height,
    })
}

#[wasm_bindgen(js_name = exportFormImage)]
pub fn export_form_image(
    image_bytes: &[u8],
    transforms: &str,
    crop_x: u32,
    crop_y: u32,
    crop_width: u32,
    crop_height: u32,
    target_width: u32,
    target_height: u32,
    brightness: f32,
    contrast: f32,
    grayscale: bool,
    background_red: u8,
    background_green: u8,
    background_blue: u8,
    output_format: &str,
    max_kilobytes: u32,
    dots_per_inch: u16,
) -> Result<EncodedImage, JsValue> {
    let options = ExportOptions {
        transforms: transforms.to_string(),
        crop_x,
        crop_y,
        crop_width,
        crop_height,
        target_width,
        target_height,
        brightness,
        contrast,
        grayscale,
        background_red,
        background_green,
        background_blue,
        output_format: OutputFormat::parse(output_format).map_err(to_js_error)?,
        max_bytes: if max_kilobytes == 0 {
            None
        } else {
            Some(u64::from(max_kilobytes) * 1024)
        },
        dots_per_inch,
    };
    let exported = process::export_image(image_bytes, &options).map_err(to_js_error)?;
    let file_size_bytes = u32::try_from(exported.bytes.len()).unwrap_or(u32::MAX);
    Ok(EncodedImage {
        bytes: exported.bytes,
        width: exported.width,
        height: exported.height,
        quality_used: exported.quality_used,
        within_target: exported.within_target,
        mime_type: exported.mime_type,
        message: exported.message,
        file_size_bytes,
    })
}

fn to_js_error(error: process::ProcessError) -> JsValue {
    JsValue::from_str(&error.to_string())
}
