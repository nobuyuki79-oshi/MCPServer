import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// ToDoデータの型定義
interface Todo {
  id: string;
  title: string;
  completed: boolean;
}

// インメモリのToDoリスト一覧（ここでは初期データを入れています）
const todos: Todo[] = [
  { id: "1", title: "MCPの学習", completed: false },
  { id: "2", title: "最初のサーバー構築", completed: false }
];

// MCPサーバーの初期化
const server = new Server(
  {
    name: "todo-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      resources: {},
      tools: {},
      prompts: {},
    },
  }
);

// ============================================
// 1. Resources（データの提供）
// ============================================

server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: [
      {
        uri: "todo://list",
        name: "現在のToDoリスト",
        description: "現在のToDoリストを提供するリソース",
        mimeType: "application/json",
      },
    ],
  };
});

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  if (request.params.uri === "todo://list") {
    return {
      contents: [
        {
          uri: request.params.uri,
          mimeType: "application/json",
          text: JSON.stringify(todos, null, 2),
        },
      ],
    };
  }
  throw new Error(`リソースが見つかりません: ${request.params.uri}`);
});

// ============================================
// 2. Tools（アクションの実行）
// ============================================

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "add_todo",
        description: "新しいToDoを追加します",
        inputSchema: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description: "追加するToDoのタイトル",
            },
          },
          required: ["title"],
        },
      },
      {
        name: "complete_todo",
        description: "指定したIDのToDoを完了済みにします",
        inputSchema: {
          type: "object",
          properties: {
            id: {
              type: "string",
              description: "完了にするToDoのID",
            },
          },
          required: ["id"],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "add_todo") {
    const title = String(args?.title);
    if (!title || title === "undefined") {
      throw new Error("タイトルは必須です");
    }
    const newTodo: Todo = {
      id: String(todos.length + 1),
      title,
      completed: false,
    };
    todos.push(newTodo);
    return {
      content: [{ type: "text", text: `新しいToDoを追加しました: ${title} (ID: ${newTodo.id})` }],
    };
  }

  if (name === "complete_todo") {
    const id = String(args?.id);
    const todo = todos.find((t) => t.id === id);
    if (!todo) {
      throw new Error(`ID ${id} のToDoは見つかりませんでした`);
    }
    todo.completed = true;
    return {
      content: [{ type: "text", text: `ToDo (ID: ${id}) を完了済みにしました` }],
    };
  }

  throw new Error(`ツールが見つかりません: ${name}`);
});

// ============================================
// 3. Prompts（プロンプト・テンプレート）
// ============================================

server.setRequestHandler(ListPromptsRequestSchema, async () => {
  return {
    prompts: [
      {
        name: "organize_todos",
        description: "AIにToDoリストを整理してもらうためのプロンプト",
        arguments: [],
      },
    ],
  };
});

server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  if (request.params.name === "organize_todos") {
    return {
      description: "ToDoリストを整理する",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `現在のリソース (todo://list) からToDoリストを読み取り、優先度順に整理して、次にやるべきことを1つ提案してください。`,
          },
        },
      ],
    };
  }
  throw new Error(`プロンプトが見つかりません: ${request.params.name}`);
});

// ============================================
// サーバーの起動処理
// ============================================
async function run() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("ToDo MCP サーバーが起動しました (stdio)");
}

run().catch((error) => {
  console.error("サーバーの実行中に致命的なエラーが発生しました:", error);
  process.exit(1);
});
