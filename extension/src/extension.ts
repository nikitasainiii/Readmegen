import * as vscode from "vscode";
import { ReadmeGenPanel } from "./panel";

export function activate(context: vscode.ExtensionContext) {
  console.log("[Extension] ReadmeGen is now active.");

  // Register command readmegen.generate
  const generateCommand = vscode.commands.registerCommand("readmegen.generate", () => {
    try {
      ReadmeGenPanel.createOrShow(context.extensionUri);
    } catch (err: any) {
      vscode.window.showErrorMessage(`Failed to activate ReadmeGen view: ${err.message}`);
    }
  });

  context.subscriptions.push(generateCommand);
}

export function deactivate() {
  console.log("[Extension] ReadmeGen has been deactivated.");
}
