import * as vscode from "vscode";
import { getRemoteUrl } from "./gitClient";

export class ReadmeGenPanel {
  public static currentPanel: ReadmeGenPanel | undefined;
  private readonly _panel: vscode.WebviewPanel;
  private readonly _extensionUri: vscode.Uri;
  private _disposables: vscode.Disposable[] = [];

  private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri) {
    this._panel = panel;
    this._extensionUri = extensionUri;

    // Set the webview's initial html content
    this._panel.webview.html = this._getHtmlForWebview();

    // Listen for when the panel is disposed
    // This happens when the user closes the panel or when the panel is closed programmatically
    this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

    // Handle messages from the webview
    this._panel.webview.onDidReceiveMessage(
      async (message) => {
        switch (message.type) {
          case "ready": {
            // Web UI is mounted and ready! Prefill details.
            await this.sendWorkspaceContextToUI();
            break;
          }
          case "openUrl": {
            if (message.url) {
              vscode.env.openExternal(vscode.Uri.parse(message.url));
            }
            break;
          }
          case "error": {
            vscode.window.showErrorMessage(`ReadmeGen Error: ${message.message}`);
            break;
          }
        }
      },
      null,
      this._disposables
    );
  }

  public static createOrShow(extensionUri: vscode.Uri) {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    // If we already have a panel, show it.
    if (ReadmeGenPanel.currentPanel) {
      ReadmeGenPanel.currentPanel._panel.reveal(column);
      return;
    }

    // Otherwise, create a new panel.
    const panel = vscode.window.createWebviewPanel(
      "readmegen",
      "ReadmeGen — AI README",
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [extensionUri]
      }
    );

    ReadmeGenPanel.currentPanel = new ReadmeGenPanel(panel, extensionUri);
  }

  private async sendWorkspaceContextToUI() {
    const config = vscode.workspace.getConfiguration("readmegen");
    const apiUrl = config.get<string>("apiUrl") || "http://localhost:3001";
    const token = config.get<string>("githubToken") || "";

    let remoteUrl: string | null = null;
    const folders = vscode.workspace.workspaceFolders;
    if (folders && folders.length > 0) {
      remoteUrl = await getRemoteUrl(folders[0].uri.fsPath);
    }

    console.log(`[Extension] Sending initial workspace prefill payload. Remote: ${remoteUrl}`);
    
    this._panel.webview.postMessage({
      type: "prefill",
      remoteUrl,
      token,
      apiUrl
    });
  }

  private _getHtmlForWebview(): string {
    const config = vscode.workspace.getConfiguration("readmegen");
    const apiUrl = config.get<string>("apiUrl") || "http://localhost:3001";
    
    // In dev, our web app is running at http://localhost:5173
    // In production, it points to our deployed web UI on Vercel
    const webUiUrl = apiUrl.includes("localhost") 
      ? "http://localhost:5173" 
      : "https://readmegen.vercel.app"; // Fallback placeholder if deployed

    // Embedded full iframe setup
    return `<!DOCTYPE html>
    <html lang="en" style="margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>ReadmeGen</title>
    </head>
    <body style="margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background-color: #050608;">
      <iframe 
        id="webview-iframe"
        src="${webUiUrl}" 
        style="width: 100%; height: 100%; border: none; overflow: hidden;"
        allow="clipboard-read; clipboard-write;"
      ></iframe>
      
      <script>
        const vscode = acquireVsCodeApi();
        const iframe = document.getElementById("webview-iframe");

        // Forward ready/openUrl actions from web iframe up to VS Code host
        window.addEventListener("message", (event) => {
          const message = event.data;
          // Security: Validate message origin when needed, or forward directly
          if (message && message.type) {
            vscode.postMessage(message);
          }
        });

        // Forward prefill packets from VS Code down to web iframe
        window.addEventListener("message", (event) => {
          if (event.data && event.data.type === "prefill") {
            iframe.contentWindow.postMessage(event.data, "*");
          }
        });
      </script>
    </body>
    </html>`;
  }

  public dispose() {
    ReadmeGenPanel.currentPanel = undefined;

    // Clean up our resources
    this._panel.dispose();

    while (this._disposables.length) {
      const x = this._disposables.pop();
      if (x) {
        x.dispose();
      }
    }
  }
}
