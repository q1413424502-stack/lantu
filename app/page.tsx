"use client";

import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import {
  BadgeInfo,
  Download,
  Eye,
  History,
  ImageIcon,
  LayoutGrid,
  PanelsTopLeft,
  RefreshCcw,
  Shirt,
  Sparkles,
  Store,
  UploadCloud,
  UserRound,
  Wand2,
  X
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const sizeOptions = [
  "original",
  "1024x1024",
  "1024x1536",
  "1536x1024",
  "1350x1800"
] as const;

const generationModelOptions = [
  { id: "gpt-image-2", label: "gpt-image-2" },
  { id: "gpt-image-2-pro", label: "gpt-image-2 Pro" }
] as const;

const modes = [
  { id: "optimize", label: "商品图优化", icon: Sparkles },
  { id: "hd", label: "高清增强", icon: Wand2 },
  { id: "tryon", label: "换装", icon: Shirt },
  { id: "pose", label: "裂变姿势", icon: LayoutGrid },
  { id: "detail", label: "详情页", icon: PanelsTopLeft },
  { id: "white", label: "白底图", icon: ImageIcon },
  { id: "scene", label: "场景图", icon: Store }
] as const;

const tryOnModes = [
  {
    label: "平铺服装换到模特身上",
    prompt:
      "将上传的平铺服装作为唯一服装商品，按照平铺图本身的风格、色调、品牌感、拍摄质感和电商视觉方向，生成同风格化的真实模特穿搭图。模特、姿势、场景、光线和整体画面风格必须与平铺商品图的视觉气质一致。严格保留服装颜色、版型、面料纹理、印花、Logo、车线、口袋、纽扣、领口、袖口、下摆和所有可见商品细节。不允许凭空改变商品细节，不允许换成其他衣服。"
  },
  {
    label: "模特图更换衣服",
    prompt:
      "把主图中的整套服装商品替换到上传的模特图中的模特身上，包括上衣、裤子、半裙、连衣裙、套装或上下装组合。模特图用于提供人物、姿势、身形比例、脸部角度、站姿、手势、拍摄角度、背景和整体穿着效果；主图服装是最高优先级商品参考。必须同时替换模特图中模特身上的上装和下装，把主图里的衣服和裤子自然穿到该模特身上；如果主图是套装或上下装组合，必须完整保留并穿到模特身上。严格保留主图服装的颜色、版型、面料纹理、印花、Logo、车线、口袋、纽扣、拉链、领口、袖口、裤腰、裤头、门襟、裤腿、裤脚、下摆和所有可见商品细节。不允许只替换上衣，不允许保留模特图原来的裤子，不允许凭空改变商品细节，不允许换成其他衣服。保持模特人物、姿势、表情、场景和光线自然。"
  },
  {
    label: "模特衣服平铺展示",
    prompt:
      "从上传的模特穿衣图中只提取模特身上穿的服装商品，包括上衣、裤子、半裙、连衣裙、套装或上下装组合，并将服装重新生成为独立的电商平铺商品图。最终画面必须只出现服装本身，不能出现任何模特、人物、头部、脸、头发、脖子、手臂、手、腿、脚、皮肤、人体轮廓、身体部位、穿着状态、室内场景、家具、植物、壁炉、地毯、生活背景或原图背景。必须完全移除人物和背景，输出干净白底或浅色纯色背景上的平铺服装图。服装不能覆盖在人身上，不能像试穿图，不能保留模特身体，不能生成悬浮在人物前面的衣服贴图。上衣和裤子需要分开自然平铺展开，套装需要完整展示上衣和下装的搭配关系。如果是裤子，必须完整展示裤腰、裤头、门襟、口袋、裤腿、裤脚、车线、版型和面料垂感。严格保留服装颜色、版型、面料纹理、印花、Logo、车线、口袋、纽扣、拉链、领口、袖口、裤腰、裤脚、下摆和所有可见商品细节。不允许重新设计服装，不允许改变款式，不允许添加人体或模特。"
  }
] as const;

const tryOnModelGenderOptions = ["随机生成模特", "女模特", "男模特"] as const;
const poseOptions = ["站姿", "坐姿", "走路姿势"] as const;
const poseTemplates = [
  "正面站立",
  "侧身站立",
  "背面展示",
  "手插口袋",
  "坐在沙发上",
  "走路展示",
  "居家自然姿势"
] as const;
const poseOutputModes = [
  { id: "separate", label: "一次性生成5张图片" },
  { id: "collage", label: "生成拼图后拆分" }
] as const;

const detailModules = [
  "面料细节图",
  "领口细节图",
  "袖口细节图",
  "口袋细节图",
  "腰部松紧细节图",
  "场景展示图",
  "尺码说明图占位",
  "卖点文案区域"
] as const;

const commerceTemplates = {
  optimize:
    "优化这张服装商品图。提升光线、清晰度、构图和电商高级感，服装商品必须与上传图片保持一致。",
  hd:
    "只对上传的商品图进行高清增强。保持原始构图、版式、视角、商品数量、商品位置、背景和裁切不变。不要生成详情页、拼图、多宫格、生活场景、模特图或额外道具。严格保留原图颜色、面料纹理、印花、车线、纽扣、口袋、领口、袖口和所有商品细节，只提升清晰度、锐度、面料质感和电商超清品质。",
  white:
    "生成干净的纯白底电商商品图。只替换背景，服装商品必须与上传图片保持一致。",
  scene:
    "将商品放入适合 TikTok Shop 的高转化生活方式场景。只改变环境，服装商品必须保持一致。"
} as const;

type ImageSize = (typeof sizeOptions)[number];
type GenerationModel = (typeof generationModelOptions)[number]["id"];
type ModeId = (typeof modes)[number]["id"];
type TryOnMode = (typeof tryOnModes)[number]["label"];

type EditImageResponse =
  | {
      image: string;
      images?: string[];
      enhancedHD?: boolean;
      failedCount?: number;
      finalSize?: string;
      generatedSize?: string;
      generatedSizes?: string[];
      mimeType?: string;
      originalSize?: string;
      model?: string;
      requestedSize?: string;
      size?: string;
      sourceSize?: string;
      warnings?: string[];
    }
  | {
      error: string;
    };

type HistoryItem = {
  id: string;
  image: string;
  mimeType: string;
  mode: string;
  prompt: string;
  size: string;
  sourceName: string;
  createdAt: string;
};

type ModeWorkspaceState = {
  prompt: string;
  sourceImage: File | null;
  detailImages: File[];
  useDetailReferences: boolean;
  poseOutputMode: (typeof poseOutputModes)[number]["id"];
  modelReferenceImages: File[];
  editedImageBase64: string;
  generatedImages: string[];
  selectedImageIndex: number;
  editedImageMimeType: string;
  isEnhancedHDResult: boolean;
  originalSize: string;
  generatedSize: string;
  resultSize: string;
};

function getSizeLabel(size: ImageSize) {
  if (size === "original") {
    return "保持原图尺寸";
  }

  if (size === "1350x1800") {
    return "1350x1800（3:4）";
  }

  return size;
}

function getModePrompt({
  detailModule,
  mode,
  poseOption,
  poseOutputMode,
  poseTemplate,
  tryOnModelGender,
  tryOnMode,
  userPrompt
}: {
  detailModule: string;
  mode: ModeId;
  poseOption: string;
  poseOutputMode: (typeof poseOutputModes)[number]["id"];
  poseTemplate: string;
  tryOnModelGender: string;
  tryOnMode: string;
  userPrompt: string;
}) {
  const custom = userPrompt.trim();

  if (mode === "pose") {
    const basePrompt = custom
      ? custom
      : `按主图的同一件服装生成新的电商商品图，姿势为：${poseTemplate}。衣服必须与上传图片完全一致，包括颜色、版型、印花、面料纹理、口袋、纽扣、领口、袖口和所有细节。每张图片使用不同的${poseTemplate}、构图和展示角度，人物和服装必须完整清晰，不允许半身裁切、不允许局部残片、不允许改变商品细节。`;

    return poseOutputMode === "collage"
      ? `${basePrompt} 生成一张标准拼图，里面包含5张完整独立的小图，5张小图之间使用清晰白色间隔分开。生成完成后必须按小图里面不同姿势的图片分成5张独立图片返回。`
      : `${basePrompt} 一次性生成5张独立图片，每张都是单独完整的电商商品图。不要生成拼图，不要生成多宫格，不要把5张图合在一张图片里。`;
  }

  if (custom) {
    return custom;
  }

  if (mode === "tryon") {
    const tryOnPrompt =
      tryOnModes.find((item) => item.label === tryOnMode)?.prompt ?? tryOnModes[0].prompt;

    return tryOnMode === "平铺服装换到模特身上"
      ? tryOnModelGender === "随机生成模特"
        ? `${tryOnPrompt}\n\n模特要求：随机生成适合该服装风格的真实电商模特，模特性别、年龄感、气质和整体风格需要与平铺服装的视觉风格匹配。`
        : `${tryOnPrompt}\n\n模特性别：${tryOnModelGender}。必须生成${tryOnModelGender}穿着该服装的真实电商模特图。`
      : tryOnPrompt;
  }

  if (mode === "detail") {
    return `生成商品详情页素材：${detailModule}。保持商品识别度和面料颜色准确，使用适合 TEMU / SHEIN / TikTok Shop 的干净电商版式。`;
  }

  return commerceTemplates[mode] ?? commerceTemplates.optimize;
}

export default function Home() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const detailFileInputRef = useRef<HTMLInputElement | null>(null);
  const modelReferenceFileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const modeWorkspacesRef = useRef<Partial<Record<ModeId, ModeWorkspaceState>>>({});
  const [activeMode, setActiveMode] = useState<ModeId>("optimize");
  const [prompt, setPrompt] = useState("");
  const [size, setSize] = useState<ImageSize>("original");
  const [generationModel, setGenerationModel] = useState<GenerationModel>("gpt-image-2");
  const [sourceImage, setSourceImage] = useState<File | null>(null);
  const [sourcePreview, setSourcePreview] = useState("");
  const [detailImages, setDetailImages] = useState<File[]>([]);
  const [detailPreviews, setDetailPreviews] = useState<string[]>([]);
  const [useDetailReferences, setUseDetailReferences] = useState(false);
  const [modelReferenceImages, setModelReferenceImages] = useState<File[]>([]);
  const [modelReferencePreviews, setModelReferencePreviews] = useState<string[]>([]);
  const [editedImageBase64, setEditedImageBase64] = useState("");
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [editedImageMimeType, setEditedImageMimeType] = useState("image/jpeg");
  const [enhanceHD, setEnhanceHD] = useState(true);
  const [isEnhancedHDResult, setIsEnhancedHDResult] = useState(false);
  const [originalSize, setOriginalSize] = useState("");
  const [generatedSize, setGeneratedSize] = useState("");
  const [resultSize, setResultSize] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [generationCount, setGenerationCount] = useState<1 | 5>(1);
  const preserveColor = true;
  const preserveShape = true;
  const preservePrint = true;
  const [tryOnMode, setTryOnMode] = useState<TryOnMode>(tryOnModes[0].label);
  const [tryOnModelGender, setTryOnModelGender] =
    useState<(typeof tryOnModelGenderOptions)[number]>("随机生成模特");
  const [poseOption, setPoseOption] = useState<(typeof poseOptions)[number]>("站姿");
  const [poseTemplate, setPoseTemplate] = useState<(typeof poseTemplates)[number]>("居家自然姿势");
  const [poseOutputMode, setPoseOutputMode] =
    useState<(typeof poseOutputModes)[number]["id"]>("separate");
  const [detailModule, setDetailModule] = useState<(typeof detailModules)[number]>("面料细节图");
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const currentMode = modes.find((mode) => mode.id === activeMode) ?? modes[0];
  const currentGenerationModel =
    generationModelOptions.find((model) => model.id === generationModel) ??
    generationModelOptions[0];
  const isHdMode = activeMode === "hd";
  const supportsHdControls = activeMode === "optimize" || isHdMode;
  const shouldEnhanceHD = isHdMode || (activeMode === "optimize" && enhanceHD);
  const shouldShowBatchPreview =
    (activeMode === "optimize" && generationCount === 5) || generatedImages.length > 1;
  const isFlatLayFromModelMode =
    activeMode === "tryon" && tryOnMode === "模特衣服平铺展示";
  const shouldUseModelReferenceImages =
    activeMode === "tryon" &&
    !["平铺服装换到模特身上", "模特衣服平铺展示"].includes(tryOnMode);
  const shouldShowDetailReferences =
    activeMode === "optimize" || activeMode === "pose";
  const detailReferenceTitle =
    activeMode === "optimize" ? "参考图" : "细节参考图";
  const detailReferenceDescription =
    activeMode === "optimize"
      ? "可选。上传效果参考图，让 AI 参考画面风格、光线、构图和电商质感。"
      : "可选。需要强化裂变姿势里的服装细节、图案、面料和参考效果时再添加。";
  const detailReferenceToggleLabel =
    activeMode === "optimize" ? "添加参考图" : "添加细节参考图";
  const detailReferenceToggleDescription =
    activeMode === "optimize"
      ? "用户可选择是否添加，可上传多张图片帮助 AI 参考想要的效果。"
      : "用户可选择是否添加，可上传多张照片帮助 AI 在裂变姿势中锁定商品细节。";
  const modelReferenceTitle =
    tryOnMode === "模特图更换衣服" ? "模特图" : "模特参考图";
  const modelReferenceDescription =
    tryOnMode === "模特图更换衣服"
      ? "上传需要换衣服的模特图，用于保留人物、姿势、身形、场景和穿着效果。"
      : "可选，可上传多张模特参考图，用于参考人物、姿势和穿着效果。";
  const finalPrompt = getModePrompt({
    detailModule,
    mode: activeMode,
    poseOption,
    poseOutputMode,
    poseTemplate,
    tryOnModelGender,
    tryOnMode,
    userPrompt: prompt
  });
  const shouldUseDetailPrompt =
    shouldShowDetailReferences && useDetailReferences && detailImages.length > 0;
  const detailReferenceInstruction =
    activeMode === "optimize"
      ? "如果上传了参考图，请参考参考图的画面风格、光线、构图、背景氛围和电商高级感。主图商品优先级最高，必须保持上传主图的商品颜色、版型、面料、印花、Logo、纽扣、口袋和所有可见细节一致。参考图只用于参考效果，不允许替换或改变商品本身。"
      : "如果上传了细节参考图，必须严格按照细节图生成衣服细节，包括面料纹理、颜色、车线、口袋形状、纽扣、领口、袖口、图案和Logo。主图用于整体构图，细节图优先级最高，不允许凭空改变商品细节。";
  const submissionPrompt = shouldUseDetailPrompt
    ? `${finalPrompt}\n\n${detailReferenceInstruction}`
    : finalPrompt;
  const displayPrompt = shouldUseDetailPrompt
    ? submissionPrompt
    : finalPrompt;

  const editedImageSrc = useMemo(() => {
    if (!editedImageBase64) {
      return "";
    }

    return `data:${editedImageMimeType};base64,${editedImageBase64}`;
  }, [editedImageBase64, editedImageMimeType]);

  function createEditedImageBlob() {
    if (!editedImageBase64) {
      return null;
    }

    const byteCharacters = atob(editedImageBase64);
    const byteNumbers = Array.from(byteCharacters, (character) =>
      character.charCodeAt(0)
    );

    return new Blob([new Uint8Array(byteNumbers)], {
      type: editedImageMimeType
    });
  }

  useEffect(() => {
    if (!sourceImage) {
      setSourcePreview("");
      return;
    }

    const objectUrl = URL.createObjectURL(sourceImage);
    setSourcePreview(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [sourceImage]);

  useEffect(() => {
    if (detailImages.length === 0) {
      setDetailPreviews([]);
      return;
    }

    const objectUrls = detailImages.map((image) => URL.createObjectURL(image));
    setDetailPreviews(objectUrls);

    return () => {
      objectUrls.forEach((objectUrl) => URL.revokeObjectURL(objectUrl));
    };
  }, [detailImages]);

  useEffect(() => {
    if (modelReferenceImages.length === 0) {
      setModelReferencePreviews([]);
      return;
    }

    const objectUrls = modelReferenceImages.map((image) => URL.createObjectURL(image));
    setModelReferencePreviews(objectUrls);

    return () => {
      objectUrls.forEach((objectUrl) => URL.revokeObjectURL(objectUrl));
    };
  }, [modelReferenceImages]);

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setError("");
    setEditedImageBase64("");
    setGeneratedImages([]);
    setSelectedImageIndex(0);
    setEditedImageMimeType("image/jpeg");
    setIsEnhancedHDResult(false);
    setOriginalSize("");
    setGeneratedSize("");
    setResultSize("");
    setSourceImage(file);
  }

  function handleDetailImageChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    setError("");
    setEditedImageBase64("");
    setGeneratedImages([]);
    setSelectedImageIndex(0);
    setEditedImageMimeType("image/jpeg");
    setIsEnhancedHDResult(false);
    setOriginalSize("");
    setGeneratedSize("");
    setResultSize("");
    if (files.length > 0) {
      setUseDetailReferences(true);
    }
    setDetailImages((images) => [...images, ...files].slice(0, 6));

    if (detailFileInputRef.current) {
      detailFileInputRef.current.value = "";
    }
  }

  function handleModelReferenceImagesChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    setError("");
    setEditedImageBase64("");
    setGeneratedImages([]);
    setSelectedImageIndex(0);
    setEditedImageMimeType("image/jpeg");
    setIsEnhancedHDResult(false);
    setOriginalSize("");
    setGeneratedSize("");
    setResultSize("");
    setModelReferenceImages(files);
  }

  function removeModelReferenceImage(index: number) {
    setModelReferenceImages((images) =>
      images.filter((_, imageIndex) => imageIndex !== index)
    );
  }

  function clearModelReferenceImages() {
    setModelReferenceImages([]);
    setModelReferencePreviews([]);

    if (modelReferenceFileInputRef.current) {
      modelReferenceFileInputRef.current.value = "";
    }
  }

  function removeDetailImage(index: number) {
    setDetailImages((images) => images.filter((_, imageIndex) => imageIndex !== index));
  }

  function clearDetailImages() {
    setDetailImages([]);
    setDetailPreviews([]);

    if (detailFileInputRef.current) {
      detailFileInputRef.current.value = "";
    }
  }

  function getCurrentWorkspaceState(): ModeWorkspaceState {
    return {
      prompt,
      sourceImage,
      detailImages,
      useDetailReferences,
      poseOutputMode,
      modelReferenceImages,
      editedImageBase64,
      generatedImages,
      selectedImageIndex,
      editedImageMimeType,
      isEnhancedHDResult,
      originalSize,
      generatedSize,
      resultSize
    };
  }

  function getEmptyWorkspaceState(): ModeWorkspaceState {
    return {
      prompt: "",
      sourceImage: null,
      detailImages: [],
      useDetailReferences: false,
      poseOutputMode: "separate",
      modelReferenceImages: [],
      editedImageBase64: "",
      generatedImages: [],
      selectedImageIndex: 0,
      editedImageMimeType: "image/jpeg",
      isEnhancedHDResult: false,
      originalSize: "",
      generatedSize: "",
      resultSize: ""
    };
  }

  function applyWorkspaceState(workspace: ModeWorkspaceState) {
    setPrompt(workspace.prompt);
    setSourceImage(workspace.sourceImage);
    setSourcePreview("");
    setDetailImages(workspace.detailImages);
    setUseDetailReferences(workspace.useDetailReferences);
    setPoseOutputMode(workspace.poseOutputMode);
    setDetailPreviews([]);
    setModelReferenceImages(workspace.modelReferenceImages);
    setModelReferencePreviews([]);
    setEditedImageBase64(workspace.editedImageBase64);
    setGeneratedImages(workspace.generatedImages);
    setSelectedImageIndex(workspace.selectedImageIndex);
    setEditedImageMimeType(workspace.editedImageMimeType);
    setIsEnhancedHDResult(workspace.isEnhancedHDResult);
    setOriginalSize(workspace.originalSize);
    setGeneratedSize(workspace.generatedSize);
    setResultSize(workspace.resultSize);
  }

  function switchModeWorkspace(nextMode: ModeId) {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setError("");
    modeWorkspacesRef.current[activeMode] = getCurrentWorkspaceState();
    applyWorkspaceState(modeWorkspacesRef.current[nextMode] ?? getEmptyWorkspaceState());

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    if (detailFileInputRef.current) {
      detailFileInputRef.current.value = "";
    }

    if (modelReferenceFileInputRef.current) {
      modelReferenceFileInputRef.current.value = "";
    }
  }

  function handleDownload() {
    downloadBase64Image(
      editedImageBase64,
      `电商商品图-${activeMode}-${resultSize || size}-${Date.now()}`
    );
  }

  function downloadBase64Image(imageBase64: string, filename: string) {
    if (!imageBase64) {
      return;
    }

    const byteCharacters = atob(imageBase64);
    const byteNumbers = Array.from(byteCharacters, (character) =>
      character.charCodeAt(0)
    );
    const blob = new Blob([new Uint8Array(byteNumbers)], {
      type: editedImageMimeType
    });

    if (!blob) {
      return;
    }

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const extension = editedImageMimeType === "image/jpeg" ? "jpg" : "png";

    link.href = objectUrl;
    link.download = `${filename}.${extension}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  }

  function downloadGeneratedImage(image: string, index: number) {
    downloadBase64Image(
      image,
      `电商商品图-${activeMode}-第${index + 1}张-${resultSize || size}-${Date.now()}`
    );
  }

  function handlePreviewImage() {
    const blob = createEditedImageBlob();

    if (!blob) {
      return;
    }

    const objectUrl = URL.createObjectURL(blob);
    const openedWindow = window.open(objectUrl, "_blank", "noopener,noreferrer");

    if (!openedWindow) {
      setError("浏览器阻止了图片预览窗口，请允许弹窗后重试。");
      URL.revokeObjectURL(objectUrl);
      return;
    }

    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  }

  function stopGeneration() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setError("已停止生成。");
  }

  async function runGeneration() {
    if (isLoading) {
      return;
    }

    setError("");
    setEditedImageBase64("");
    setGeneratedImages([]);
    setSelectedImageIndex(0);

    if (!sourceImage) {
      setError("请先上传一张原图。");
      return;
    }

    if (!submissionPrompt.trim()) {
      setError("请输入图片编辑提示词或选择一个功能模板。");
      return;
    }

    setIsLoading(true);
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const formData = new FormData();
      formData.append("mainImage", sourceImage);

      if (shouldUseDetailPrompt) {
        detailImages.forEach((image) => {
          formData.append("detailImages", image);
        });
      }

      if (shouldUseModelReferenceImages) {
        modelReferenceImages.forEach((image) => {
          formData.append("modelReferenceImages", image);
        });
      }

      formData.append("prompt", submissionPrompt);
      formData.append("mode", activeMode);
      formData.append("poseOutputMode", poseOutputMode);
      formData.append("model", generationModel);
      formData.append("size", size);
      formData.append("preserveColor", String(preserveColor));
      formData.append("preserveShape", String(isFlatLayFromModelMode ? false : preserveShape));
      formData.append("preservePrint", String(preservePrint));
      formData.append("enhanceHD", String(shouldEnhanceHD));
      formData.append(
        "count",
        String(activeMode === "optimize" ? generationCount : activeMode === "pose" ? 5 : 1)
      );

      const response = await fetch("/api/edit-image", {
        method: "POST",
        body: formData,
        signal: abortController.signal
      });

      const responseText = await response.text();
      let data: EditImageResponse;

      try {
        data = JSON.parse(responseText) as EditImageResponse;
      } catch {
        throw new Error("生成出错，联系客服");
      }

      if (!response.ok || "error" in data) {
        throw new Error(
          "error" in data
            ? data.error
            : response.status >= 500
              ? "生成出错，联系客服"
              : "请求失败，请稍后重试。"
        );
      }

      const mimeType = data.mimeType ?? "image/jpeg";
      const outputSize = data.size ?? size;
      const imageList = data.images?.length ? data.images : [data.image];
      const previewImage = data.image ?? imageList[0];

      setGeneratedImages(imageList);
      setSelectedImageIndex(0);
      setEditedImageBase64(previewImage);
      setEditedImageMimeType(mimeType);
      setIsEnhancedHDResult(Boolean(data.enhancedHD));
      setOriginalSize(data.originalSize ?? outputSize);
      setGeneratedSize(data.generatedSize ?? data.sourceSize ?? "");
      setResultSize(outputSize);
      setError(
        data.failedCount && data.failedCount > 0
          ? `部分生成失败，已返回 ${imageList.length} 张成功结果。`
          : ""
      );
      setHistory((items) => [
        {
          id: crypto.randomUUID(),
          createdAt: new Date().toLocaleTimeString("zh-CN", {
            hour: "2-digit",
            minute: "2-digit"
          }),
          image: previewImage,
          mimeType,
          mode: currentMode.label,
          prompt: finalPrompt,
          size: outputSize,
          sourceName: sourceImage.name
        },
        ...items
      ].slice(0, 10));
    } catch (currentError) {
      if (currentError instanceof DOMException && currentError.name === "AbortError") {
        setError("已停止生成。");
        return;
      }

      setError(
        currentError instanceof Error
          ? currentError.message
          : "请求失败，请稍后重试。"
      );
    } finally {
      if (abortControllerRef.current === abortController) {
        abortControllerRef.current = null;
      }

      setIsLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runGeneration();
  }

  function restoreHistory(item: HistoryItem) {
    setEditedImageBase64(item.image);
    setGeneratedImages([item.image]);
    setSelectedImageIndex(0);
    setEditedImageMimeType(item.mimeType);
    setIsEnhancedHDResult(false);
    setOriginalSize(item.size);
    setGeneratedSize("");
    setResultSize(item.size);
    setPrompt(item.prompt);
  }

  function selectGeneratedImage(image: string, index: number) {
    if (activeMode === "pose") {
      setSelectedImageIndex(index);
      return;
    }

    setEditedImageBase64(image);
    setSelectedImageIndex(index);
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="grid min-h-screen grid-cols-1 gap-4 p-4 xl:grid-cols-[240px_minmax(420px,1fr)_460px]">
        <aside className="flex flex-col gap-4 rounded-lg border bg-card/80 p-3">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="flex size-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Store />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold">蓝图AI设计</h1>
              <p className="truncate text-xs text-muted-foreground">TEMU / SHEIN / TikTok Shop 商品图智能编辑</p>
            </div>
          </div>
          <nav className="flex flex-col gap-1">
            {modes.map((mode) => {
              const Icon = mode.icon;
              const isActive = mode.id === activeMode;

              return (
                <button
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  }`}
                  key={mode.id}
                  onClick={() => {
                    if (mode.id !== activeMode) {
                      switchModeWorkspace(mode.id);
                    }

                    setActiveMode(mode.id);
                    setError("");
                  }}
                  type="button"
                >
                  <Icon />
                  {mode.label}
                </button>
              );
            })}
          </nav>
          <div className="mt-auto rounded-md border bg-background/60 p-3 text-xs leading-5 text-muted-foreground">
            默认使用 TEMU 1350×1800（3:4）工作流，最终下载图保持原图宽高。
          </div>
        </aside>

        <form className="flex min-h-0 flex-col gap-4" onSubmit={handleSubmit}>
          <header className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card/75 px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-md bg-secondary">
                <currentMode.icon />
              </div>
              <div>
                <h2 className="text-lg font-semibold">{currentMode.label}</h2>
                <p className="text-sm text-muted-foreground">专业服装运营图片编辑工作台</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">
                模型：{currentGenerationModel.label}
              </Badge>
              <Badge variant="outline">图片编辑模式</Badge>
              <Badge variant="outline">颜色锁定</Badge>
              {shouldEnhanceHD ? (
                <Badge variant="outline">电商超清模式</Badge>
              ) : null}
              <Badge variant="outline">深色主题</Badge>
            </div>
          </header>

          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 2xl:grid-cols-[320px_minmax(420px,1fr)]">
            <section className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UploadCloud /> 主图上传
                  </CardTitle>
                  <CardDescription>上传服装图、平铺图或模特图。</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <input
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleImageChange}
                    ref={fileInputRef}
                    type="file"
                  />
                  <button
                    className="flex min-h-44 w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-muted text-center text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    onClick={() => fileInputRef.current?.click()}
                    type="button"
                  >
                    {sourcePreview ? (
                      <img
                        alt="主图预览"
                        className="max-h-40 w-full object-contain"
                        src={sourcePreview}
                      />
                    ) : (
                      <>
                        <ImageIcon />
                        <span>选择主图文件</span>
                      </>
                    )}
                  </button>
                  <p className="truncate text-sm text-muted-foreground">
                    {sourceImage ? sourceImage.name : "尚未上传主图"}
                  </p>
                  {activeMode === "optimize" ? (
                    <div className="rounded-md border bg-background/70 p-3">
                      <input
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        multiple
                        onChange={handleDetailImageChange}
                        ref={detailFileInputRef}
                        type="file"
                      />
                      <div className="mb-3">
                        <div className="flex items-center gap-2 text-sm font-medium">
                          <ImageIcon className="size-4" />
                          参考图
                        </div>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          可选。上传想参考的效果图，AI 会参考光线、构图、背景氛围和电商质感。
                        </p>
                      </div>
                      <button
                        className="flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted text-center text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                        onClick={() => detailFileInputRef.current?.click()}
                        type="button"
                      >
                        <ImageIcon />
                        <span>
                          {detailImages.length > 0 ? "继续添加参考图" : "选择参考图文件"}
                        </span>
                        <span className="text-xs">已添加 {detailImages.length}/6 张</span>
                      </button>
                      {detailImages.length > 0 ? (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          {detailImages.map((image, index) => (
                            <div
                              className="group relative overflow-hidden rounded-md border bg-muted"
                              key={`${image.name}-${image.lastModified}-${index}`}
                            >
                              <img
                                alt={`参考图 ${index + 1}`}
                                className="aspect-[3/4] w-full object-cover"
                                src={detailPreviews[index]}
                              />
                              <button
                                aria-label={`移除参考图 ${index + 1}`}
                                className="absolute right-1 top-1 rounded bg-background/90 p-1 text-foreground shadow transition-colors hover:bg-destructive hover:text-destructive-foreground"
                                onClick={() => removeDetailImage(index)}
                                type="button"
                              >
                                <X className="size-4" />
                              </button>
                              <p className="truncate px-2 py-1 text-xs text-muted-foreground">
                                {image.name}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {detailImages.length > 0 ? (
                        <Button
                          className="mt-3"
                          onClick={clearDetailImages}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          清空参考图
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              {activeMode === "pose" ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ImageIcon /> {detailReferenceTitle}
                    </CardTitle>
                    <CardDescription>
                      {detailReferenceDescription}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <input
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      multiple
                      onChange={handleDetailImageChange}
                      ref={detailFileInputRef}
                      type="file"
                    />
                    <div className="flex items-center justify-between gap-3 rounded-md border bg-background/70 p-3">
                      <div className="min-w-0">
                        <Label className="text-sm" htmlFor="detail-reference-toggle">
                          {detailReferenceToggleLabel}
                        </Label>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {detailReferenceToggleDescription}
                        </p>
                      </div>
                      <Switch
                        checked={useDetailReferences}
                        id="detail-reference-toggle"
                        onCheckedChange={(checked) => {
                          setUseDetailReferences(checked);

                          if (!checked) {
                            clearDetailImages();
                          }
                        }}
                      />
                    </div>

                    {useDetailReferences ? (
                      <button
                        className="flex min-h-28 w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-muted text-center text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                        onClick={() => detailFileInputRef.current?.click()}
                        type="button"
                      >
                        <ImageIcon />
                        <span>
                          {detailImages.length > 0
                            ? `继续添加${detailReferenceTitle}`
                            : `选择${detailReferenceTitle}`}
                        </span>
                        <span className="text-xs">
                          已添加 {detailImages.length}/6 张
                        </span>
                      </button>
                    ) : null}

                    {useDetailReferences && detailImages.length > 0 ? (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {detailImages.map((image, index) => (
                          <div
                            className="group relative overflow-hidden rounded-md border bg-muted"
                            key={`${image.name}-${image.lastModified}-${index}`}
                          >
                            <img
                              alt={`${detailReferenceTitle} ${index + 1}`}
                              className="aspect-[3/4] w-full object-cover"
                              src={detailPreviews[index]}
                            />
                            <button
                              aria-label={`移除${detailReferenceTitle} ${index + 1}`}
                              className="absolute right-1 top-1 rounded bg-background/90 p-1 text-foreground shadow transition-colors hover:bg-destructive hover:text-destructive-foreground"
                              onClick={() => removeDetailImage(index)}
                              type="button"
                            >
                              <X className="size-4" />
                            </button>
                            <p className="truncate px-2 py-1 text-xs text-muted-foreground">
                              {image.name}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {useDetailReferences && detailImages.length > 0 ? (
                      <Button
                        onClick={clearDetailImages}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        清空{detailReferenceTitle}
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}

              {shouldUseModelReferenceImages ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <UserRound /> {modelReferenceTitle}
                    </CardTitle>
                    <CardDescription>
                      {modelReferenceDescription}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <input
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      multiple
                      onChange={handleModelReferenceImagesChange}
                      ref={modelReferenceFileInputRef}
                      type="file"
                    />
                    <button
                      className="flex min-h-36 w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-muted text-center text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                      onClick={() => modelReferenceFileInputRef.current?.click()}
                      type="button"
                    >
                      <UserRound />
                      <span>选择{modelReferenceTitle}</span>
                    </button>
                    {modelReferenceImages.length > 0 ? (
                      <div className="grid grid-cols-2 gap-2">
                        {modelReferenceImages.map((image, index) => (
                          <div
                            className="overflow-hidden rounded-md border bg-background/70"
                            key={`${image.name}-${image.lastModified}-${index}`}
                          >
                            {modelReferencePreviews[index] ? (
                              <img
                                alt={`${modelReferenceTitle} ${index + 1}`}
                                className="h-28 w-full object-cover"
                                src={modelReferencePreviews[index]}
                              />
                            ) : null}
                            <div className="flex items-center gap-2 p-2">
                              <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                                {image.name}
                              </p>
                              <Button
                                onClick={() => removeModelReferenceImage(index)}
                                size="sm"
                                type="button"
                                variant="outline"
                              >
                                移除
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        未上传{modelReferenceTitle}
                      </p>
                    )}
                    {modelReferenceImages.length > 0 ? (
                      <Button
                        onClick={clearModelReferenceImages}
                        type="button"
                        variant="outline"
                      >
                        清空{modelReferenceTitle}
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}

              <Card>
                <CardHeader>
                  <CardTitle>模型</CardTitle>
                  <CardDescription>
                    选择当前功能使用的图片编辑模型。
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <select
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onChange={(event) =>
                      setGenerationModel(event.target.value as GenerationModel)
                    }
                    value={generationModel}
                  >
                    {generationModelOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </CardContent>
              </Card>

              {isHdMode ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Wand2 /> 高清增强
                    </CardTitle>
                    <CardDescription>
                      使用电商超清模式自动增强商品图。
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    <div className="rounded-md border bg-background/60 p-3">
                      <div className="rounded-md border bg-background/70 p-3 text-sm leading-6 text-muted-foreground">
                        专门用于 TEMU / SHEIN / TikTok Shop。输出衣服边缘清晰、面料纹理清晰、无AI涂抹感、无模糊感、无低清晰度问题。
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3 rounded-md border bg-background/70 p-3">
                        <div className="min-w-0">
                          <Label className="text-sm" htmlFor="enhance-hd">
                            高清增强
                          </Label>
                          <p className="mt-1 text-xs leading-5 text-muted-foreground">
                            电商超清模式：强化衣服边缘、面料纹理、印花、车线、纽扣和口袋细节。
                          </p>
                        </div>
                        <Switch
                          checked={shouldEnhanceHD}
                          disabled={isHdMode}
                          id="enhance-hd"
                          onCheckedChange={setEnhanceHD}
                        />
                      </div>
                    </div>
                    {error ? (
                      <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                        {error}
                      </div>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      <Button disabled={isLoading} size="lg" type="submit">
                        <Sparkles data-icon="inline-start" />
                        {isLoading ? "生成中..." : "开始高清增强"}
                      </Button>
                      {isLoading ? (
                        <Button
                          className="border-destructive/60 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={stopGeneration}
                          size="lg"
                          type="button"
                          variant="outline"
                        >
                          停止生成
                        </Button>
                      ) : null}
                      <Button
                        disabled={isLoading || !sourceImage}
                        onClick={() => void runGeneration()}
                        size="lg"
                        type="button"
                        variant="outline"
                      >
                        <RefreshCcw data-icon="inline-start" />
                        重新增强
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="flex flex-col">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Wand2 /> 修改要求
                    </CardTitle>
                    <CardDescription>
                      可留空使用当前功能模板，也可手动填写修改要求。
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    {activeMode === "optimize" ? (
                      <div className="rounded-md border bg-background/60 p-3">
                        <div className="mb-3 flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium">生成数量</p>
                            <p className="text-xs text-muted-foreground">
                              5 张会使用同一个修改要求，生成不同构图、光线和场景效果。
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {[1, 5].map((count) => (
                            <Button
                              key={count}
                              onClick={() => setGenerationCount(count as 1 | 5)}
                              type="button"
                              variant={generationCount === count ? "default" : "secondary"}
                            >
                              {count === 1 ? "生成 1 张" : "生成 5 张"}
                            </Button>
                          ))}
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-3 rounded-md border bg-background/70 p-3">
                          <div className="min-w-0">
                            <Label className="text-sm" htmlFor="enhance-hd">
                              高清增强
                            </Label>
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">
                              电商超清模式：强化衣服边缘、面料纹理、印花、车线、纽扣和口袋细节。
                            </p>
                          </div>
                          <Switch
                            checked={shouldEnhanceHD}
                            id="enhance-hd"
                            onCheckedChange={setEnhanceHD}
                          />
                        </div>
                      </div>
                    ) : null}
                  <Textarea
                    className="min-h-48 resize-none text-base leading-7"
                    onChange={(event) => setPrompt(event.target.value)}
                    placeholder="在这输入你的要求，比如：优化这张服装商品图。提升光线、清晰度、构图和电商高级感，服装商品必须与上传图片保持一致。"
                    value={prompt}
                  />
                  {activeMode !== "tryon" ? (
                    <div className="rounded-md border bg-background/60 p-3 text-xs leading-5 text-muted-foreground">
                      当前修改要求：{displayPrompt}
                    </div>
                  ) : null}
                  {error ? (
                    <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                      {error}
                    </div>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={isLoading} size="lg" type="submit">
                      <Sparkles data-icon="inline-start" />
                      {isLoading ? "生成中..." : "生成商品图"}
                    </Button>
                    {isLoading ? (
                      <Button
                        className="border-destructive/60 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={stopGeneration}
                        size="lg"
                        type="button"
                        variant="outline"
                      >
                        停止生成
                      </Button>
                    ) : null}
                    <Button
                      disabled={isLoading || !sourceImage}
                      onClick={() => void runGeneration()}
                      size="lg"
                      type="button"
                      variant="outline"
                    >
                      <RefreshCcw data-icon="inline-start" />
                      重新生成
                    </Button>
                  </div>
                  </CardContent>
                </Card>
              )}
            </section>

            <section className="flex min-h-0 flex-col gap-4">
              {activeMode !== "optimize" ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BadgeInfo /> 功能参数
                    </CardTitle>
                    <CardDescription>每个功能都有独立 prompt 模板。</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    {activeMode === "tryon" ? (
                      <div className="grid gap-3">
                        <div className="grid gap-2">
                          {tryOnModes.map((item) => (
                            <Button
                              key={item.label}
                              onClick={() => setTryOnMode(item.label)}
                              type="button"
                              variant={tryOnMode === item.label ? "default" : "secondary"}
                            >
                              {item.label}
                            </Button>
                          ))}
                        </div>
                        {tryOnMode === "平铺服装换到模特身上" ? (
                          <div className="grid gap-2 rounded-md border bg-background/60 p-3 sm:grid-cols-3">
                            {tryOnModelGenderOptions.map((item) => (
                              <Button
                                key={item}
                                onClick={() => setTryOnModelGender(item)}
                                type="button"
                                variant={tryOnModelGender === item ? "default" : "secondary"}
                              >
                                {item}
                              </Button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {activeMode === "pose" ? (
                      <div className="grid gap-3">
                        <div className="grid gap-2 rounded-md border bg-background/60 p-3 sm:grid-cols-2">
                          {poseOutputModes.map((item) => (
                            <Button
                              key={item.id}
                              onClick={() => setPoseOutputMode(item.id)}
                              type="button"
                              variant={poseOutputMode === item.id ? "default" : "secondary"}
                            >
                              {item.label}
                            </Button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {poseTemplates.map((item) => (
                            <Button
                              key={item}
                              onClick={() => setPoseTemplate(item)}
                              size="sm"
                              type="button"
                              variant={poseTemplate === item ? "default" : "secondary"}
                            >
                              {item}
                            </Button>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {activeMode === "detail" ? (
                      <div className="flex flex-wrap gap-2">
                        {detailModules.map((item) => (
                          <Button
                            key={item}
                            onClick={() => setDetailModule(item)}
                            size="sm"
                            type="button"
                            variant={detailModule === item ? "default" : "secondary"}
                          >
                            {item}
                          </Button>
                        ))}
                      </div>
                    ) : null}

                    {activeMode === "hd" ? (
                      <div className="rounded-md border bg-background/60 p-3 text-sm leading-6 text-muted-foreground">
                        {commerceTemplates.hd}
                      </div>
                    ) : null}

                    {["white", "scene"].includes(activeMode) ? (
                      <div className="rounded-md border bg-background/60 p-3 text-sm text-muted-foreground">
                        {commerceTemplates[activeMode as keyof typeof commerceTemplates]}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}

              <Card className="flex min-h-0 flex-1 flex-col">
                <CardHeader>
                  <CardTitle>原图 / 结果图</CardTitle>
                  <CardDescription>
                    支持对比、下载，最终图片保持原图宽高。
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3">
                  <div className="grid flex-1 grid-cols-2 gap-3">
                    <div className="flex min-h-96 items-center justify-center rounded-lg border bg-muted">
                      {sourcePreview ? (
                        <img alt="原图" className="max-h-[640px] w-full object-contain" src={sourcePreview} />
                      ) : (
                        <span className="text-sm text-muted-foreground">原图</span>
                      )}
                    </div>
                    <div className="flex min-h-96 items-center justify-center rounded-lg border bg-muted">
                      {editedImageSrc ? (
                        <img
                          alt="生成图"
                          className="max-h-[640px] w-full object-contain"
                          src={editedImageSrc}
                        />
                      ) : (
                        <span className="text-sm text-muted-foreground">生成图</span>
                      )}
                    </div>
                  </div>
                  {shouldShowBatchPreview ? (
                    <div className="grid grid-cols-5 gap-2">
                      {Array.from({ length: 5 }, (_, index) => {
                        const image = generatedImages[index];

                        return image ? (
                          <div
                            className={`overflow-hidden rounded-md border bg-background p-1 transition-colors ${
                              selectedImageIndex === index
                                ? "border-primary ring-2 ring-primary/40"
                                : "hover:border-primary/60"
                            }`}
                            key={`${image.slice(0, 16)}-${index}`}
                          >
                            <button
                              className="block w-full"
                              onClick={() => selectGeneratedImage(image, index)}
                              type="button"
                            >
                              <img
                                alt={`生成结果 ${index + 1}`}
                                className="aspect-[3/4] w-full rounded object-cover"
                                src={`data:${editedImageMimeType};base64,${image}`}
                              />
                            </button>
                            <span className="mt-1 block text-center text-xs text-muted-foreground">
                              第 {index + 1} 张
                            </span>
                            <Button
                              className="mt-2 w-full"
                              onClick={() => downloadGeneratedImage(image, index)}
                              size="sm"
                              type="button"
                              variant="outline"
                            >
                              <Download data-icon="inline-start" />
                              下载
                            </Button>
                          </div>
                        ) : (
                          <div
                            className="flex aspect-[3/4] flex-col items-center justify-center rounded-md border border-dashed bg-background/60 p-2 text-center text-xs text-muted-foreground"
                            key={`empty-result-${index}`}
                          >
                            <ImageIcon className="mb-2 size-5" />
                            <span>{isLoading ? "生成中" : `待生成 ${index + 1}`}</span>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                  {editedImageSrc ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="secondary">{resultSize || "已生成"}</Badge>
                        {originalSize ? (
                          <Badge variant="outline">原图尺寸 {originalSize}</Badge>
                        ) : null}
                        {generatedSize ? (
                          <Badge variant="outline">生成图尺寸 {generatedSize}</Badge>
                        ) : null}
                        <Badge variant={isEnhancedHDResult ? "secondary" : "outline"}>
                          {isEnhancedHDResult ? "已高清增强" : "未高清增强"}
                        </Badge>
                        {generatedImages.length > 1 ? (
                          <Badge variant="secondary">
                            已选第 {selectedImageIndex + 1} 张
                          </Badge>
                        ) : null}
                        <Badge variant="outline">图片质量 100</Badge>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button onClick={handlePreviewImage} type="button" variant="outline">
                          <Eye data-icon="inline-start" />
                          浏览图片
                        </Button>
                        <Button onClick={handleDownload} type="button">
                          <Download data-icon="inline-start" />
                          下载图片
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </section>
          </div>
        </form>

        <aside className="flex min-h-0 flex-col gap-4">
          <Card className="min-h-0 flex-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History /> 生成历史
              </CardTitle>
              <CardDescription>最近 10 次结果，点击恢复预览。</CardDescription>
            </CardHeader>
            <CardContent className="flex max-h-[520px] flex-col gap-3 overflow-auto">
              {history.length === 0 ? (
                <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                  暂无历史记录
                </div>
              ) : (
                history.map((item) => (
                  <button
                    className="flex gap-3 rounded-md border bg-background p-2 text-left transition-colors hover:bg-accent"
                    key={item.id}
                    onClick={() => restoreHistory(item)}
                    type="button"
                  >
                    <img
                      alt="历史图"
                      className="size-16 rounded-md object-cover"
                      src={`data:${item.mimeType};base64,${item.image}`}
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate text-sm font-medium">{item.mode}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {item.sourceName}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {item.size} · {item.createdAt}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </main>
  );
}
