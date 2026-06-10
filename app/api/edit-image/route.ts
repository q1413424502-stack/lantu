import OpenAI, { toFile } from "openai";
import { NextResponse } from "next/server";
import sharp from "sharp";

export const runtime = "nodejs";

const allowedSizes = [
  "original",
  "1024x1024",
  "1024x1536",
  "1536x1024",
  "1350x1800"
] as const;
const allowedImageTypes = ["image/png", "image/jpeg", "image/webp"] as const;
const allowedGenerateCounts = [1, 5] as const;
const maxImageBytes = 50 * 1024 * 1024;
const upscaleOutputSize = "1350x1800";
const upscaleSourceSize = "1024x1536";
const allowedModels = ["gpt-image-2", "gpt-image-2-pro"] as const;

type ImageSize = (typeof allowedSizes)[number];
type ApiImageSize = Exclude<ImageSize, typeof upscaleOutputSize | "original">;

type SourceDimensions = {
  width: number;
  height: number;
  density?: number;
};

type ImageApiConfig = {
  apiKey: string;
  apiKeyName: string;
  baseURL?: string;
  endpointPath: string;
  model: string;
  modelConfigured: boolean;
  providerName: string;
};

type ImageApiDataItem = {
  b64_json?: string;
  image_url?: string;
  url?: string;
};

type ImageEditBatchResult = {
  data: ImageApiDataItem[];
  failed: number;
  warnings: string[];
};

const colorPreservationPrompt = [
  "Strictly preserve the original garment color.",
  "Do not change the fabric color, pattern, print, logo, buttons, collar, cuffs, or pocket details.",
  "Only edit the requested area.",
  "Keep the product identical to the uploaded image.",
  "Maintain original hue, saturation, brightness, and fabric texture."
].join("\n");

const shapePreservationPrompt = [
  "Strictly preserve the original garment silhouette and fit.",
  "Do not alter the garment length, cut, drape, sleeve shape, neckline, waistline, hem, or proportions.",
  "Keep the clothing structure identical to the uploaded image."
].join("\n");

const printPreservationPrompt = [
  "Strictly preserve all prints, graphics, embroidery, labels, logos, stripes, checks, and surface patterns.",
  "Do not redraw, simplify, remove, or reposition any visible pattern or printed detail.",
  "Keep every decorative garment detail identical to the uploaded image."
].join("\n");

const batchVariationPrompt = [
  "Generate five distinct e-commerce image variations from the same user prompt.",
  "Each variation should use a different visual treatment, such as composition, background, lighting, camera angle, model presentation, pose, or styling context.",
  "Do not create five near-duplicate images.",
  "Keep the uploaded garment identical across all variations."
].join("\n");

const detailReferencePrompt = [
  "Strictly follow the uploaded detail reference image.",
  "The generated garment must match the detail image in fabric texture, color, stitching, pocket shape, buttons, collar, cuffs, pattern, logo, and all visible product details.",
  "Do not invent or change product details.",
  "Use the main image for overall composition, and use the detail image as the highest-priority reference for garment details.",
  "如果上传了细节参考图，必须严格按照细节图生成衣服细节，包括面料纹理、颜色、车线、口袋形状、纽扣、领口、袖口、图案和Logo。",
  "主图用于整体构图，细节图优先级最高，不允许凭空改变商品细节。"
].join("\n");

const modelReferencePrompt = [
  "If model reference images are uploaded, use them as references for the person, pose, body proportion, styling direction, and wearing effect.",
  "Keep the uploaded garment from the main image as the highest-priority product reference.",
  "Do not change the garment color, fabric texture, print, logo, stitching, buttons, collar, cuffs, pockets, or visible product details.",
  "The model reference images are only for model appearance, pose, and fit presentation.",
  "如果上传了模特参考图，请参考模特参考图的人物、姿势、身形比例、风格方向和上身效果。",
  "主图中的服装商品优先级最高，必须严格保留衣服颜色、面料纹理、印花、Logo、车线、纽扣、领口、袖口、口袋和所有可见商品细节。",
  "模特参考图只用于参考人物和穿着展示，不允许改变商品细节。"
].join("\n");

const hdEnhancementPrompt = [
  "Ultra high resolution.",
  "Extremely sharp details.",
  "High textile fidelity.",
  "Preserve fabric texture.",
  "Preserve stitching details.",
  "Preserve garment details.",
  "High-end commercial product photography.",
  "TEMU listing quality.",
  "SHEIN listing quality.",
  "TikTok Shop listing quality.",
  "8K quality.",
  "Ultra realistic.",
  "E-commerce ultra-clear mode for TEMU, SHEIN, and TikTok Shop.",
  "Enhance the uploaded image only.",
  "Keep the original composition, layout, camera angle, product count, product placement, background, and crop.",
  "Do not create a collage.",
  "Do not create a detail page.",
  "Do not create multiple panels.",
  "Do not create lifestyle scenes.",
  "Do not add a model or person.",
  "Do not add extra products or props.",
  "Do not redesign the image.",
  "Only improve sharpness, clarity, texture fidelity, and clean e-commerce quality.",
  "Keep garment edges crisp and clean.",
  "Keep fabric texture clear.",
  "No AI smearing.",
  "No blurry details.",
  "No low-resolution artifacts.",
  "Preserve original garment color, fabric texture, prints, stitching details, buttons, and pocket details."
].join("\n");

function isAllowedSize(value: FormDataEntryValue | null): value is ImageSize {
  return typeof value === "string" && allowedSizes.includes(value as ImageSize);
}

function isAllowedImageType(value: string) {
  return allowedImageTypes.includes(value as (typeof allowedImageTypes)[number]);
}

function getGenerateCount(value: FormDataEntryValue | null) {
  const count = typeof value === "string" ? Number(value) : 1;

  return allowedGenerateCounts.includes(count as (typeof allowedGenerateCounts)[number])
    ? count
    : 1;
}

function getRequestedModel(value: FormDataEntryValue | null) {
  return typeof value === "string" &&
    allowedModels.includes(value as (typeof allowedModels)[number])
    ? value
    : "";
}

function shouldPreserveColor(value: FormDataEntryValue | null) {
  return value !== "false";
}

function shouldPreserveDetail(value: FormDataEntryValue | null) {
  return value !== "false";
}

function shouldEnhanceHD(value: FormDataEntryValue | null) {
  return value !== "false";
}

function getOptionalImage(value: FormDataEntryValue | null) {
  return value instanceof File && value.size > 0 ? value : null;
}

function getOptionalImages(values: FormDataEntryValue[]) {
  return values.filter((value): value is File => value instanceof File && value.size > 0);
}

function validateUploadedImage(image: File, label: string) {
  if (!isAllowedImageType(image.type)) {
    return `${label}格式不支持，请上传 PNG、JPG 或 WebP 图片。`;
  }

  if (image.size > maxImageBytes) {
    return `${label}文件不能超过 50MB。`;
  }

  return "";
}

function getFinalPrompt({
  count,
  enhanceHD,
  hasDetailImage,
  hasModelReferenceImages,
  preserveColor,
  preservePrint,
  preserveShape,
  prompt
}: {
  count: number;
  enhanceHD: boolean;
  hasDetailImage: boolean;
  hasModelReferenceImages: boolean;
  preserveColor: boolean;
  preservePrint: boolean;
  preserveShape: boolean;
  prompt: string;
}) {
  const rules = [];

  if (preserveColor) {
    rules.push(colorPreservationPrompt);
  }

  if (preserveShape) {
    rules.push(shapePreservationPrompt);
  }

  if (preservePrint) {
    rules.push(printPreservationPrompt);
  }

  if (count === 5) {
    rules.push(batchVariationPrompt);
  }

  if (hasDetailImage) {
    rules.push(detailReferencePrompt);
  }

  if (hasModelReferenceImages) {
    rules.push(modelReferencePrompt);
  }

  if (enhanceHD) {
    rules.push(hdEnhancementPrompt);
  }

  return rules.length > 0 ? `${prompt}\n\n${rules.join("\n\n")}` : prompt;
}

function shouldUseInputFidelity(model: string) {
  return model === "gpt-image-1";
}

function getImageApiConfig(requestedModel = ""): ImageApiConfig | null {
  const usesProChannel = requestedModel === "gpt-image-2-pro";
  const genericApiKey = usesProChannel
    ? process.env.IMAGE_API_PRO_KEY
    : process.env.IMAGE_API_KEY;
  const micuApiKey = usesProChannel
    ? process.env.MICU_PRO_API_KEY
    : process.env.MICU_API_KEY;
  const openaiApiKey = usesProChannel
    ? process.env.OPENAI_PRO_API_KEY
    : process.env.OPENAI_API_KEY;
  const apiKey = genericApiKey || micuApiKey || openaiApiKey;

  if (!apiKey) {
    return null;
  }

  const usesGenericApi = Boolean(genericApiKey);
  const usesMicu = !usesGenericApi && Boolean(micuApiKey);
  const baseURL =
    (usesProChannel
      ? process.env.IMAGE_API_PRO_BASE_URL ||
        process.env.MICU_PRO_BASE_URL ||
        process.env.MICU_PRO_BASEURL ||
        process.env.OPENAI_PRO_BASE_URL
      : undefined) ||
    process.env.IMAGE_API_BASE_URL ||
    process.env.MICU_BASE_URL ||
    process.env.MICU_BASEURL ||
    (usesMicu ? "https://www.micuapi.ai" : process.env.OPENAI_BASE_URL);
  const configuredModel =
    (usesProChannel
      ? process.env.IMAGE_API_PRO_MODEL ||
        process.env.MICU_PRO_MODEL ||
        process.env.OPENAI_PRO_IMAGE_EDIT_MODEL
      : undefined) ||
    process.env.IMAGE_API_MODEL ||
    process.env.MICU_MODEL ||
    process.env.OPENAI_IMAGE_EDIT_MODEL;
  const endpointPath =
    (usesProChannel ? process.env.IMAGE_API_PRO_ENDPOINT_PATH : undefined) ||
    process.env.IMAGE_API_ENDPOINT_PATH ||
    "/v1/images/edits";

  return {
    apiKey,
    apiKeyName: usesGenericApi
      ? "IMAGE_API_KEY"
      : usesMicu
        ? "MICU_API_KEY"
        : "OPENAI_API_KEY",
    baseURL,
    endpointPath,
    model: configuredModel || requestedModel || "gpt-image-2",
    modelConfigured: Boolean(configuredModel),
    providerName: usesGenericApi
      ? "自定义图片 API"
      : usesMicu
        ? "米醋图片 API"
        : "OpenAI"
  };
}

function getImageEditsURL(baseURL: string, endpointPath: string) {
  const normalizedBaseURL = baseURL.replace(/\/$/, "");
  const normalizedEndpointPath = endpointPath.startsWith("/")
    ? endpointPath
    : `/${endpointPath}`;

  if (normalizedBaseURL.endsWith("/v1") && normalizedEndpointPath.startsWith("/v1/")) {
    return `${normalizedBaseURL}${normalizedEndpointPath.replace(/^\/v1/, "")}`;
  }

  return `${normalizedBaseURL}${normalizedEndpointPath}`;
}

function getApiImageSize(size: ImageSize, sourceDimensions: SourceDimensions): ApiImageSize {
  if (size === "original") {
    const aspectRatio = sourceDimensions.width / sourceDimensions.height;

    if (aspectRatio > 1.15) {
      return "1536x1024";
    }

    if (aspectRatio < 0.85) {
      return "1024x1536";
    }

    return "1024x1024";
  }

  return size === upscaleOutputSize ? upscaleSourceSize : size;
}

async function getImageDimensions(sourceBuffer: Buffer): Promise<SourceDimensions> {
  const metadata = await sharp(sourceBuffer).metadata();

  if (!metadata.width || !metadata.height) {
    throw new Error("无法读取原图尺寸，请换一张图片重试。");
  }

  return {
    width: metadata.width,
    height: metadata.height,
    density: metadata.density
  };
}

async function resizeImageToOriginalJpegBase64(
  imageBase64: string,
  sourceBuffer: Buffer,
  sourceDimensions: SourceDimensions
) {
  const fittedImage = await sharp(Buffer.from(imageBase64, "base64"))
    .resize(sourceDimensions.width, sourceDimensions.height, {
      background: { r: 255, g: 255, b: 255, alpha: 1 },
      fit: "contain",
      kernel: sharp.kernel.lanczos3
    })
    .png()
    .toBuffer();

  let output = sharp(sourceBuffer)
    .resize(sourceDimensions.width, sourceDimensions.height, {
      fit: "fill",
      kernel: sharp.kernel.lanczos3
    })
    .composite([{ input: fittedImage, left: 0, top: 0 }]);

  if (sourceDimensions.density) {
    output = output.withMetadata({ density: sourceDimensions.density });
  }

  const finalImage = await output
    .jpeg({
      chromaSubsampling: "4:4:4",
      quality: 100
    })
    .toBuffer();

  return finalImage.toString("base64");
}

async function getBase64ImageSize(imageBase64: string) {
  const metadata = await sharp(Buffer.from(imageBase64, "base64")).metadata();

  return metadata.width && metadata.height
    ? `${metadata.width}x${metadata.height}`
    : "";
}

async function splitPoseCollageToFiveImages(imageBase64: string) {
  const imageBuffer = Buffer.from(imageBase64, "base64");
  const metadata = await sharp(imageBuffer).metadata();

  if (!metadata.width || !metadata.height) {
    return [imageBase64];
  }

  const width = metadata.width;
  const height = metadata.height;
  const detectedCrops = await detectPoseCollageCrops(imageBuffer, width, height);
  const crops =
    detectedCrops.length >= 5
      ? detectedCrops.slice(0, 5)
      : getFallbackPoseCollageCrops(width, height);

  return Promise.all(
    crops.map(async (crop) => {
      const croppedImage = await sharp(imageBuffer)
        .extract(crop)
        .jpeg({
          chromaSubsampling: "4:4:4",
          quality: 100
        })
        .toBuffer();

      return croppedImage.toString("base64");
    })
  );
}

type CropArea = {
  left: number;
  top: number;
  width: number;
  height: number;
};

function getFallbackPoseCollageCrops(width: number, height: number): CropArea[] {
  const topHeight = Math.round(height * 0.5);
  const bottomHeight = height - topHeight;
  const topItemWidth = Math.floor(width / 2);
  const bottomItemWidth = Math.floor(width / 3);

  return [
    { left: 0, top: 0, width: topItemWidth, height: topHeight },
    { left: topItemWidth, top: 0, width: width - topItemWidth, height: topHeight },
    { left: 0, top: topHeight, width: bottomItemWidth, height: bottomHeight },
    { left: bottomItemWidth, top: topHeight, width: bottomItemWidth, height: bottomHeight },
    {
      left: bottomItemWidth * 2,
      top: topHeight,
      width: width - bottomItemWidth * 2,
      height: bottomHeight
    }
  ];
}

async function detectPoseCollageCrops(
  imageBuffer: Buffer,
  originalWidth: number,
  originalHeight: number
): Promise<CropArea[]> {
  const analysisWidth = 360;
  const analysisHeight = Math.max(1, Math.round((originalHeight / originalWidth) * analysisWidth));
  const { data, info } = await sharp(imageBuffer)
    .resize(analysisWidth, analysisHeight, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mask = new Uint8Array(info.width * info.height);

  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const index = (y * info.width + x) * info.channels;
      const red = data[index] ?? 255;
      const green = data[index + 1] ?? 255;
      const blue = data[index + 2] ?? 255;
      const max = Math.max(red, green, blue);
      const min = Math.min(red, green, blue);
      const isWhiteGutter = red > 242 && green > 242 && blue > 242 && max - min < 18;

      mask[y * info.width + x] = isWhiteGutter ? 0 : 1;
    }
  }

  const visited = new Uint8Array(mask.length);
  const components: CropArea[] = [];
  const minArea = Math.round(info.width * info.height * 0.015);

  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const startIndex = y * info.width + x;

      if (!mask[startIndex] || visited[startIndex]) {
        continue;
      }

      const queue = [startIndex];
      visited[startIndex] = 1;
      let cursor = 0;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let area = 0;

      while (cursor < queue.length) {
        const current = queue[cursor];
        cursor += 1;
        area += 1;
        const currentX = current % info.width;
        const currentY = Math.floor(current / info.width);
        minX = Math.min(minX, currentX);
        maxX = Math.max(maxX, currentX);
        minY = Math.min(minY, currentY);
        maxY = Math.max(maxY, currentY);

        const neighbors = [
          currentX > 0 ? current - 1 : -1,
          currentX < info.width - 1 ? current + 1 : -1,
          currentY > 0 ? current - info.width : -1,
          currentY < info.height - 1 ? current + info.width : -1
        ];

        for (const next of neighbors) {
          if (next >= 0 && mask[next] && !visited[next]) {
            visited[next] = 1;
            queue.push(next);
          }
        }
      }

      const boxWidth = maxX - minX + 1;
      const boxHeight = maxY - minY + 1;

      if (area >= minArea && boxWidth > info.width * 0.12 && boxHeight > info.height * 0.18) {
        const padding = 4;
        const left = Math.max(0, minX - padding);
        const top = Math.max(0, minY - padding);
        const right = Math.min(info.width, maxX + 1 + padding);
        const bottom = Math.min(info.height, maxY + 1 + padding);

        components.push({
          left: Math.round((left / info.width) * originalWidth),
          top: Math.round((top / info.height) * originalHeight),
          width: Math.max(1, Math.round(((right - left) / info.width) * originalWidth)),
          height: Math.max(1, Math.round(((bottom - top) / info.height) * originalHeight))
        });
      }
    }
  }

  return components
    .sort((a, b) => a.top - b.top || a.left - b.left)
    .filter((crop, index, all) => {
      return !all.some((other, otherIndex) => {
        if (otherIndex === index) {
          return false;
        }

        const cropArea = crop.width * crop.height;
        const overlapLeft = Math.max(crop.left, other.left);
        const overlapTop = Math.max(crop.top, other.top);
        const overlapRight = Math.min(crop.left + crop.width, other.left + other.width);
        const overlapBottom = Math.min(crop.top + crop.height, other.top + other.height);
        const overlap =
          Math.max(0, overlapRight - overlapLeft) * Math.max(0, overlapBottom - overlapTop);

        return overlap / cropArea > 0.8 && other.width * other.height > cropArea;
      });
    });
}

async function ensureImageMatchesSourceSize(
  imageBase64: string,
  sourceBuffer: Buffer,
  sourceDimensions: SourceDimensions
) {
  return resizeImageToOriginalJpegBase64(
    imageBase64,
    sourceBuffer,
    sourceDimensions
  );
}

async function getImageItemBase64(item: ImageApiDataItem) {
  if (item.b64_json) {
    return item.b64_json;
  }

  const imageURL = item.url || item.image_url;

  if (!imageURL) {
    return "";
  }

  if (imageURL.startsWith("data:")) {
    const commaIndex = imageURL.indexOf(",");

    return commaIndex >= 0 ? imageURL.slice(commaIndex + 1) : "";
  }

  const response = await fetch(imageURL);

  if (!response.ok) {
    throw {
      status: response.status,
      code: "image_download_failed",
      message: "图片接口返回了 URL，但下载生成图失败。"
    };
  }

  const imageBuffer = Buffer.from(await response.arrayBuffer());

  return imageBuffer.toString("base64");
}

function getErrorDetails(error: unknown) {
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;

    return {
      status: typeof record.status === "number" ? record.status : undefined,
      code: typeof record.code === "string" ? record.code : undefined,
      message:
        typeof record.message === "string"
          ? record.message
          : "OpenAI 图片编辑请求失败"
    };
  }

  return {
    status: undefined,
    code: undefined,
    message: "OpenAI 图片编辑请求失败"
  };
}

function shouldFallbackToGptImage1(error: unknown) {
  const details = getErrorDetails(error);
  const message = details.message.toLowerCase();
  const code = details.code?.toLowerCase() ?? "";

  return (
    details.status === 400 ||
    details.status === 403 ||
    details.status === 404 ||
    code.includes("permission") ||
    code.includes("model") ||
    message.includes("permission") ||
    message.includes("access") ||
    message.includes("model") ||
    message.includes("not found") ||
    message.includes("unsupported") ||
    message.includes("does not support") ||
    message.includes("edit")
  );
}

function toClientError(error: unknown) {
  const details = getErrorDetails(error);
  const lowerMessage = details.message.toLowerCase();
  const lowerCode = details.code?.toLowerCase() ?? "";

  if (details.status === 401) {
    return {
      status: 401,
      error: "OpenAI API Key 无效或没有权限，请检查 OPENAI_API_KEY。"
    };
  }

  if (
    details.status === 403 ||
    lowerMessage.includes("permission") ||
    lowerMessage.includes("access") ||
    lowerCode.includes("permission")
  ) {
    return {
      status: details.status ?? 403,
      error: "当前 API Key 没有图片编辑模型权限，请确认模型访问权限和项目配置。"
    };
  }

  if (
    lowerMessage.includes("image") &&
    (lowerMessage.includes("format") ||
      lowerMessage.includes("mime") ||
      lowerMessage.includes("png") ||
      lowerMessage.includes("jpeg") ||
      lowerMessage.includes("jpg") ||
      lowerMessage.includes("webp"))
  ) {
    return {
      status: details.status ?? 400,
      error: "图片格式不支持，请上传 PNG、JPG 或 WebP 图片。"
    };
  }

  if (
    details.status === 502 ||
    details.status === 503 ||
    details.status === 504 ||
    lowerCode.includes("invalid_proxy_response") ||
    lowerMessage.includes("non-json") ||
    lowerMessage.includes("非 json") ||
    lowerMessage.includes("valid json") ||
    lowerMessage.includes("中转站")
  ) {
    return {
      status: details.status ?? 502,
      error: details.message || "上游图片接口暂时不可用，请稍后重试。"
    };
  }

  return {
    status: details.status ?? 500,
    error: details.message || "请求失败，请稍后重试。"
  };
}

async function editImage({
  apiConfig,
  apiCount,
  enhanceHD,
  hasDetailImage,
  hasModelReferenceImages,
  images,
  model,
  prompt,
  preserveColor,
  preservePrint,
  preserveShape,
  count,
  size
}: {
  apiCount: number;
  apiConfig: ImageApiConfig;
  count: number;
  enhanceHD: boolean;
  hasDetailImage: boolean;
  hasModelReferenceImages: boolean;
  images: File[];
  model: string;
  prompt: string;
  preserveColor: boolean;
  preservePrint: boolean;
  preserveShape: boolean;
  size: ApiImageSize;
}) {
  const finalPrompt = getFinalPrompt({
    count,
    enhanceHD,
    hasDetailImage,
    hasModelReferenceImages,
    preserveColor,
    preservePrint,
    preserveShape,
    prompt
  });

  if (apiConfig.baseURL) {
    const proxyFormData = new FormData();
    proxyFormData.append("model", model);
    images.forEach((image) => {
      proxyFormData.append("image", image);
    });
    proxyFormData.append("prompt", finalPrompt);
    proxyFormData.append("size", size);
    proxyFormData.append("n", String(apiCount));

    if (shouldUseInputFidelity(model)) {
      proxyFormData.append("input_fidelity", "high");
    }

    const imageEditsURL = getImageEditsURL(apiConfig.baseURL, apiConfig.endpointPath);
    const response = await fetch(
      imageEditsURL,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiConfig.apiKey}`
        },
        body: proxyFormData
      }
    );

    const responseText = await response.text();
    let data: {
      data?: Array<{ b64_json?: string }>;
      error?: { code?: string; message?: string; type?: string };
    };

    try {
      data = JSON.parse(responseText) as typeof data;
    } catch {
      console.error("[image-api] non-json response", {
        model,
        provider: apiConfig.providerName,
        status: response.status,
        url: imageEditsURL,
        responsePreview: responseText.slice(0, 300)
      });

      throw {
        status: response.status || 502,
        code: "invalid_proxy_response",
        message: "生成出错，联系客服"
      };
    }

    if (!response.ok) {
      console.error("[image-api] request failed", {
        code: data.error?.code ?? data.error?.type,
        message: data.error?.message,
        model,
        provider: apiConfig.providerName,
        status: response.status,
        url: imageEditsURL
      });

      throw {
        status: response.status,
        code: data.error?.code ?? data.error?.type,
        message: data.error?.message ?? "OpenAI 图片编辑请求失败"
      };
    }

    console.info("[image-api] request ok", {
      count,
      enhanceHD,
      imageCount: data.data?.length ?? 0,
      model,
      provider: apiConfig.providerName,
      status: response.status,
      url: imageEditsURL
    });

    return data;
  }

  const client = new OpenAI({
    apiKey: apiConfig.apiKey,
  });
  const imageFiles = await Promise.all(
    images.map(async (image, index) => {
      const imageBuffer = Buffer.from(await image.arrayBuffer());

      return toFile(imageBuffer, image.name || `source-image-${index + 1}.png`, {
        type: image.type
      });
    })
  );

  return client.images.edit({
    model,
    image: imageFiles,
    prompt: finalPrompt,
    size,
    n: apiCount,
    ...(shouldUseInputFidelity(model) ? { input_fidelity: "high" } : {})
  });
}

async function editImages({
  apiConfig,
  count,
  enhanceHD,
  hasDetailImage,
  hasModelReferenceImages,
  images,
  model,
  preserveColor,
  preservePrint,
  preserveShape,
  prompt,
  size
}: {
  apiConfig: ImageApiConfig;
  count: number;
  enhanceHD: boolean;
  hasDetailImage: boolean;
  hasModelReferenceImages: boolean;
  images: File[];
  model: string;
  preserveColor: boolean;
  preservePrint: boolean;
  preserveShape: boolean;
  prompt: string;
  size: ApiImageSize;
}) {
  const result = await editImage({
    apiCount: count,
    apiConfig,
    count,
    enhanceHD,
    hasDetailImage,
    hasModelReferenceImages,
    images,
    model,
    preserveColor,
    preservePrint,
    preserveShape,
    prompt,
    size
  });
  const data = result.data ?? [];
  const failed = Math.max(count - data.length, 0);
  const warnings =
    failed > 0
      ? [`上游接口只返回 ${data.length} 张成功结果，少于请求的 ${count} 张。`]
      : [];

  return {
    data,
    failed,
    warnings
  } satisfies ImageEditBatchResult;
}

export async function POST(request: Request) {
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "请求体必须是 FormData。" }, { status: 400 });
  }

  const mainImage = getOptionalImage(formData.get("mainImage")) ??
    getOptionalImage(formData.get("image"));
  const legacyDetailImage = getOptionalImage(formData.get("detailImage"));
  const detailImages = [
    ...getOptionalImages(formData.getAll("detailImages")),
    ...(legacyDetailImage ? [legacyDetailImage] : [])
  ].slice(0, 6);
  const modelReferenceImages = getOptionalImages(
    formData.getAll("modelReferenceImages")
  );
  const modeValue = formData.get("mode");
  const promptValue = formData.get("prompt");
  const preserveColorValue = formData.get("preserveColor");
  const preservePrintValue = formData.get("preservePrint");
  const preserveShapeValue = formData.get("preserveShape");
  const enhanceHDValue = formData.get("enhanceHD");
  const modelValue = formData.get("model");
  const poseOutputModeValue = formData.get("poseOutputMode");
  const sizeValue = formData.get("size");
  const countValue = formData.get("count");
  const mode = typeof modeValue === "string" ? modeValue : "";
  const poseOutputMode =
    poseOutputModeValue === "collage" ? "collage" : "separate";
  const prompt = typeof promptValue === "string" ? promptValue.trim() : "";
  const preserveColor = shouldPreserveColor(preserveColorValue);
  const preservePrint = shouldPreserveDetail(preservePrintValue);
  const preserveShape = shouldPreserveDetail(preserveShapeValue);
  const enhanceHD = shouldEnhanceHD(enhanceHDValue);
  const requestedModel = getRequestedModel(modelValue);
  const count = mode === "hd" ? 1 : getGenerateCount(countValue);
  const apiConfig = getImageApiConfig(requestedModel);

  if (!apiConfig) {
    return NextResponse.json(
      { error: "缺少 IMAGE_API_KEY、MICU_API_KEY 或 OPENAI_API_KEY，请先配置环境变量。" },
      { status: 500 }
    );
  }

  if (!mainImage) {
    return NextResponse.json({ error: "请上传一张主图。" }, { status: 400 });
  }

  const mainImageError = validateUploadedImage(mainImage, "主图");

  if (mainImageError) {
    return NextResponse.json({ error: mainImageError }, { status: 400 });
  }

  for (let index = 0; index < detailImages.length; index += 1) {
    const detailImageError = validateUploadedImage(
      detailImages[index],
      `细节参考图 ${index + 1}`
    );

    if (detailImageError) {
      return NextResponse.json({ error: detailImageError }, { status: 400 });
    }
  }

  for (let index = 0; index < modelReferenceImages.length; index += 1) {
    const modelReferenceImageError = validateUploadedImage(
      modelReferenceImages[index],
      `模特参考图 ${index + 1}`
    );

    if (modelReferenceImageError) {
      return NextResponse.json({ error: modelReferenceImageError }, { status: 400 });
    }
  }

  const sourceBuffer = Buffer.from(await mainImage.arrayBuffer());
  const inputImages = [
    mainImage,
    ...detailImages,
    ...(mode === "tryon" ? modelReferenceImages : [])
  ];

  if (!prompt) {
    return NextResponse.json({ error: "请输入图片编辑提示词。" }, { status: 400 });
  }

  if (!isAllowedSize(sizeValue)) {
    return NextResponse.json(
      {
        error:
          "图片尺寸无效，请选择保持原图尺寸、1024x1024、1024x1536、1536x1024 或 1350x1800。"
      },
      { status: 400 }
    );
  }

  const requestedSize = sizeValue;
  let sourceDimensions: SourceDimensions;

  try {
    sourceDimensions = await getImageDimensions(sourceBuffer);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "无法读取原图尺寸，请换一张图片重试。"
      },
      { status: 400 }
    );
  }
  const apiSize = getApiImageSize(requestedSize, sourceDimensions);
  const hasConfiguredModel = apiConfig.modelConfigured || Boolean(requestedModel);
  const primaryModel = requestedModel || apiConfig.model;
  const fallbackModel = "gpt-image-1";
  let model = primaryModel;

  try {
    let result;

    try {
      result = await editImages({
        apiConfig,
        images: inputImages,
        enhanceHD,
        hasDetailImage: detailImages.length > 0,
        hasModelReferenceImages: mode === "tryon" && modelReferenceImages.length > 0,
        model: primaryModel,
        count,
        prompt,
        preserveColor,
        preservePrint,
        preserveShape,
        size: apiSize
      });
    } catch (error) {
      if (
        !hasConfiguredModel &&
        primaryModel !== fallbackModel &&
        shouldFallbackToGptImage1(error)
      ) {
        model = fallbackModel;
        result = await editImages({
          apiConfig,
          images: inputImages,
          enhanceHD,
          hasDetailImage: detailImages.length > 0,
          hasModelReferenceImages: mode === "tryon" && modelReferenceImages.length > 0,
          model: fallbackModel,
          count,
          prompt,
          preserveColor,
          preservePrint,
          preserveShape,
          size: apiSize
        });
      } else {
        throw error;
      }
    }

    const editedImages =
      (await Promise.all(
        result.data?.map((item) => getImageItemBase64(item)) ?? []
      )).filter((imageBase64): imageBase64 is string => Boolean(imageBase64));

    if (editedImages.length === 0) {
      return NextResponse.json(
        { error: "OpenAI 没有返回图片数据，请稍后重试。" },
        { status: 502 }
      );
    }

    const shouldSplitPoseCollage =
      mode === "pose" &&
      poseOutputMode === "collage" &&
      count === 5 &&
      editedImages.length === 1;
    const normalizedEditedImages = shouldSplitPoseCollage
      ? await splitPoseCollageToFiveImages(editedImages[0])
      : editedImages;
    const previewImage = shouldSplitPoseCollage
      ? await ensureImageMatchesSourceSize(editedImages[0], sourceBuffer, sourceDimensions)
      : "";
    const generatedImageSizes = await Promise.all(
      normalizedEditedImages.map((editedImage) => getBase64ImageSize(editedImage))
    );
    const outputImages = await Promise.all(
      normalizedEditedImages.map((editedImage) =>
        ensureImageMatchesSourceSize(editedImage, sourceBuffer, sourceDimensions)
      )
    );
    const finalSize = `${sourceDimensions.width}x${sourceDimensions.height}`;

    return NextResponse.json({
      image: previewImage || outputImages[0],
      images: outputImages,
      enhancedHD: enhanceHD,
      failedCount: Math.max(count - outputImages.length, 0),
      finalSize,
      generatedSize: generatedImageSizes[0] || "",
      generatedSizes: generatedImageSizes,
      mimeType: "image/jpeg",
      model,
      count: outputImages.length,
      preserveColor,
      preservePrint,
      preserveShape,
      requestedSize,
      sourceSize: apiSize,
      originalSize: finalSize,
      size: finalSize,
      warnings: result.warnings
    });
  } catch (error) {
    const errorDetails = getErrorDetails(error);

    if (
      detailImages.length > 0 &&
      (errorDetails.status === 400 || errorDetails.status === 403)
    ) {
      return NextResponse.json(
        {
          error:
            "当前 API Key 或模型不支持细节参考图的多图编辑，请确认图片编辑模型权限，或先移除细节参考图后重试。"
        },
        { status: errorDetails.status }
      );
    }

    const clientError = toClientError(error);
    return NextResponse.json(
      { error: clientError.error },
      { status: clientError.status }
    );
  }
}
