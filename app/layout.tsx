import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "蓝图AI设计",
  description: "使用图片编辑接口编辑并下载图片"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
