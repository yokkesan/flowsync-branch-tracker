# FlowSync Branch Tracker

FlowSync Branch Trackerは、FlowSync Pulseと連携するVS Code拡張機能です。

現在開いているGitリポジトリやブランチ情報を取得し、FlowSync PulseのAPIへ送信することで、バーチャルオフィス上に現在の作業状況を表示します。

## 主な機能

- 現在のGitブランチ情報の取得
- リポジトリ情報の取得
- チケット番号の抽出
- FlowSync Pulse APIへの作業情報送信
- ブランチ変更の検知
- 定期的なHeartbeat送信
- 接続状態の表示
- APIトークンの安全な保存

## 技術構成

- TypeScript
- VS Code Extension API
- esbuild
- ESLint
- npm

## FlowSync Pulseとの連携

本拡張機能は、FlowSync Pulseのサブプロジェクトとして動作します。

VS Code上の作業情報をFlowSync Pulseへ送信し、以下の機能に利用します。

- 現在作業中のブランチ表示
- チケット・タスク情報の可視化
- 作業セッションの開始・更新・終了
- ユーザーごとの作業履歴保存

## 開発状況

現在は、VS Code拡張機能の開発環境再構築と初期動作確認まで完了しています。

今後、Git情報取得、API認証、ブランチ変更検知、Heartbeat送信を実装します。

## 注意事項

本プロジェクトは現在開発中です。  
仕様や構成は、実装状況に応じて変更される可能性があります。