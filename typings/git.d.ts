// typings/git.d.ts
import * as vscode from 'vscode';

export interface API {
    repositories: Repository[];
}

export interface GitExtension {
    readonly enabled: boolean;
    getAPI(version: number): API;
}

export interface Repository {
    state: {
        HEAD: Branch | undefined;
        onDidChange: (listener: () => void) => void;
    };
}

export interface Branch {
    readonly name?: string;
}

// vscode.extensions.getExtension<GitExtension>('vscode.git') で使えるようにする