const push = jest.fn();
const login = jest.fn();
const register = jest.fn();
const logout = jest.fn();
const acceptToken = jest.fn();
let mockUser = null;
let mockQuery = { id: "7" };

jest.mock("next/head", () => ({
  __esModule: true,
  default: ({ children }) => children,
}));

jest.mock("next/router", () => ({
  useRouter: () => ({
    locale: "en",
    isReady: true,
    query: mockQuery,
    push,
  }),
}));

jest.mock("next-i18next", () => ({
  useTranslation: () => ({
    t: (key, options) => (options?.count === undefined ? key : `${key}:${options.count}`),
    i18n: { language: "en" },
  }),
}));

jest.mock("../context/SiteSettingsContext", () => ({
  useSiteSettings: () => ({ siteName: "D.E.R.F." }),
}));

jest.mock("../context/AuthContext", () => ({
  useAuth: () => ({
    user: mockUser,
    loading: false,
    login,
    register,
    logout,
    acceptToken,
  }),
}));

jest.mock("../lib/forumApi", () => ({
  fetchThreads: jest.fn(),
  fetchThread: jest.fn(),
  fetchThreadPosts: jest.fn(),
  createThread: jest.fn(),
  createPost: jest.fn(),
  editPost: jest.fn(),
  fetchVkLoginStatus: jest.fn(),
}));

jest.mock("../lib/chatApi", () => ({
  LIVE_CHAT_ROOM: "live",
  fetchChatMessages: jest.fn(),
  sendChatMessage: jest.fn(),
  chatSocketUrl: jest.fn(() => "ws://localhost:8000/api/v1/ws/live"),
}));

import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { sendChatMessage } from "../lib/chatApi";
import { fetchChatMessages } from "../lib/chatApi";
import {
  createPost,
  createThread,
  editPost,
  fetchThread,
  fetchThreadPosts,
  fetchThreads,
  fetchVkLoginStatus,
} from "../lib/forumApi";
import Chat from "../pages/chat";
import Forum from "../pages/forum";
import ForumThread from "../pages/forum/[id]";
import Login from "../pages/login";

class FakeSocket {
  static instances = [];

  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    FakeSocket.instances.push(this);
  }

  send(payload) {
    this.sent.push(payload);
  }

  close() {
    this.readyState = 3;
    if (this.onclose) this.onclose();
  }

  open() {
    this.readyState = 1;
    if (this.onopen) this.onopen();
  }

  receive(payload) {
    if (this.onmessage) this.onmessage({ data: payload });
  }
}

describe("community pages", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = null;
    mockQuery = { id: "7" };
    window.localStorage.clear();
    window.history.replaceState(null, "", "/login");
    fetchVkLoginStatus.mockResolvedValue({ configured: false });
    FakeSocket.instances = [];
    global.WebSocket = FakeSocket;
    global.WebSocket.OPEN = 1;
  });

  it("signs in through AuthContext", async () => {
    login.mockResolvedValueOnce({ username: "alex" });
    render(<Login />);
    const form = screen.getByLabelText("auth.username").closest("form");
    expect(form).toHaveAttribute("method", "post");
    expect(form).toHaveAttribute("action", "/api/v1/auth/login");
    expect(screen.getByLabelText("auth.username")).toHaveAttribute("name", "username");
    expect(screen.getByLabelText("auth.password")).toHaveAttribute("name", "password");
    fireEvent.change(screen.getByLabelText("auth.username"), { target: { value: "alex" } });
    fireEvent.change(screen.getByLabelText("auth.password"), { target: { value: "secret123" } });
    fireEvent.submit(form);
    await waitFor(() => expect(login).toHaveBeenCalledWith("alex", "secret123"));
    expect(push).toHaveBeenCalledWith("/");
  });

  it("signs in with the values the browser put in the named fields", async () => {
    login.mockResolvedValueOnce({ username: "alex" });
    render(<Login />);
    const username = screen.getByLabelText("auth.username");
    const password = screen.getByLabelText("auth.password");
    username.value = "alex";
    password.value = "secret123";
    fireEvent.submit(username.closest("form"));
    await waitFor(() => expect(login).toHaveBeenCalledWith("alex", "secret123"));
    expect(push).toHaveBeenCalledWith("/");
    await waitFor(() => {
      expect(screen.queryByText("auth.vkNotConfigured")).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "auth.vkLogin" })).not.toBeInTheDocument();
    });
  });

  it("shows the failed sign-in message from the form redirect", async () => {
    mockQuery = { signin: "failed" };
    render(<Login />);
    expect(await screen.findByText("auth.failed")).toBeInTheDocument();
  });

  it("accepts an access token returned by the form login redirect", async () => {
    acceptToken.mockResolvedValueOnce({ username: "alex" });
    window.history.replaceState(null, "", "/login#access_token=form-token");
    render(<Login />);
    await waitFor(() => expect(acceptToken).toHaveBeenCalledWith("form-token"));
    expect(push).toHaveBeenCalledWith("/");
  });

  it("still accepts a VK token returned by the VK callback redirect", async () => {
    acceptToken.mockResolvedValueOnce({ username: "alex" });
    window.history.replaceState(null, "", "/login#vk_token=vk-token");
    render(<Login />);
    await waitFor(() => expect(acceptToken).toHaveBeenCalledWith("vk-token"));
    expect(push).toHaveBeenCalledWith("/");
  });

  it("offers VK sign-in when the app is configured", async () => {
    fetchVkLoginStatus.mockResolvedValueOnce({ configured: true });
    render(<Login />);
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "auth.vkLogin" })).toBeInTheDocument(),
    );
  });

  it("registers through AuthContext", async () => {
    register.mockResolvedValueOnce({ username: "alex" });
    render(<Login />);
    fireEvent.click(screen.getByRole("button", { name: "actions.signUp" }));
    fireEvent.change(screen.getByLabelText("auth.username"), { target: { value: "alex" } });
    fireEvent.change(screen.getByLabelText("auth.email"), {
      target: { value: "alex@example.com" },
    });
    fireEvent.change(screen.getByLabelText("auth.password"), { target: { value: "secret123" } });
    fireEvent.submit(screen.getByLabelText("auth.username").closest("form"));
    await waitFor(() =>
      expect(register).toHaveBeenCalledWith({
        username: "alex",
        email: "alex@example.com",
        password: "secret123",
      }),
    );
  });

  it("lists forum threads", async () => {
    fetchThreads.mockResolvedValueOnce([
      {
        id: 7,
        title: "General",
        created_at: "2026-01-01T10:00:00",
        starter_author_name: "D.E.R.F.",
        starter_vk_user_id: -211531138,
        reply_count: 2,
        last_activity_at: "2026-01-03T10:00:00",
        excerpt: "How we record metal at home.",
      },
    ]);
    render(<Forum />);
    await waitFor(() => expect(screen.getByText("General")).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /General/ })).toHaveAttribute("href", "/forum/7");
    expect(screen.getByText("How we record metal at home.")).toBeInTheDocument();
    expect(screen.getByText("forum.startedBy")).toBeInTheDocument();
    expect(screen.getByText("forum.replyCount:2")).toBeInTheDocument();
  });

  it("creates a thread when signed in", async () => {
    mockUser = { username: "alex" };
    fetchThreads.mockResolvedValueOnce([]);
    createThread.mockResolvedValueOnce({ id: 8, title: "Tour" });
    render(<Forum />);
    fireEvent.change(screen.getByLabelText("forum.title"), { target: { value: "Tour" } });
    fireEvent.click(screen.getByRole("button", { name: "actions.createThread" }));
    await waitFor(() => expect(createThread).toHaveBeenCalledWith("Tour"));
    expect(push).toHaveBeenCalledWith("/forum/8");
  });

  it("shows posts for an existing thread", async () => {
    fetchThread.mockResolvedValueOnce({ id: 7, title: "General" });
    fetchThreadPosts.mockResolvedValueOnce([
      {
        id: 1,
        content: "Hello forum",
        author_name: "D.E.R.F.",
        vk_user_id: -211531138,
        created_at: "2026-01-01T10:00:00",
      },
    ]);
    render(<ForumThread />);
    await waitFor(() => expect(screen.getByText("Hello forum")).toBeInTheDocument());
    expect(screen.getByText("General")).toBeInTheDocument();
    expect(screen.getByText("D.E.R.F.")).toBeInTheDocument();
    expect(screen.getByText("forum.threadOpener")).toBeInTheDocument();
    expect(screen.getByText("forum.bandAccount")).toBeInTheDocument();
  });

  it("lets the signed-in author edit a post", async () => {
    mockUser = { id: 4, username: "alex" };
    fetchThread.mockResolvedValueOnce({ id: 7, title: "General" });
    fetchThreadPosts.mockResolvedValueOnce([
      {
        id: 1,
        author_id: 4,
        author_name: "Alex",
        content: "Hello forum",
        created_at: "2026-01-01T10:00:00",
      },
    ]);
    editPost.mockResolvedValueOnce({
      id: 1,
      author_id: 4,
      author_name: "Alex",
      content: "Updated forum",
      created_at: "2026-01-01T10:00:00",
      edited_at: "2026-01-01T11:00:00",
    });
    render(<ForumThread />);
    await waitFor(() => expect(screen.getByText("Hello forum")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "forum.edit" }));
    fireEvent.change(screen.getByLabelText("forum.edit"), { target: { value: "Updated forum" } });
    fireEvent.click(screen.getByRole("button", { name: "forum.save" }));
    await waitFor(() => expect(editPost).toHaveBeenCalledWith(1, "Updated forum"));
    expect(screen.getByText("Updated forum")).toBeInTheDocument();
  });

  it("shows a 404 page when the thread is missing", async () => {
    const missing = new Error("missing");
    missing.response = { status: 404 };
    fetchThread.mockRejectedValueOnce(missing);
    fetchThreadPosts.mockRejectedValueOnce(missing);
    render(<ForumThread />);
    await waitFor(() => expect(screen.getByText("404")).toBeInTheDocument());
    expect(screen.queryByText("empty.posts")).not.toBeInTheDocument();
  });

  it("replies on an existing thread", async () => {
    mockUser = { username: "alex" };
    fetchThread.mockResolvedValueOnce({ id: 7, title: "General" });
    fetchThreadPosts.mockResolvedValueOnce([]);
    createPost.mockResolvedValueOnce({
      id: 2,
      content: "Reply",
      created_at: "2026-01-01T11:00:00",
    });
    render(<ForumThread />);
    await waitFor(() => expect(screen.getByText("General")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("forum.post"), { target: { value: "Reply" } });
    fireEvent.click(screen.getByRole("button", { name: "forum.reply" }));
    await waitFor(() => expect(createPost).toHaveBeenCalledWith("7", "Reply"));
    expect(screen.getByText("Reply")).toBeInTheDocument();
  });

  it("shows refreshing for guests without opening a websocket", async () => {
    fetchChatMessages.mockResolvedValue([]);
    render(<Chat />);
    await waitFor(() => expect(screen.getByText("chat.refreshing")).toBeInTheDocument());
    expect(FakeSocket.instances).toHaveLength(0);
  });

  it("shows load failed when history cannot be read", async () => {
    fetchChatMessages.mockRejectedValue(new Error("network"));
    render(<Chat />);
    await waitFor(() => expect(screen.getByText("chat.loadFailed")).toBeInTheDocument());
  });

  it("loads chat history and stays on the websocket", async () => {
    mockUser = { username: "listener" };
    window.localStorage.setItem("derf_access_token", "listener-token");
    fetchChatMessages.mockResolvedValue([
      {
        id: 1,
        content: "hello live room",
        sender_name: "listener",
        sent_at: "2026-01-01T10:00:00",
      },
    ]);
    render(<Chat />);
    await waitFor(() => expect(screen.getByText("hello live room")).toBeInTheDocument());
    expect(screen.getByText("listener")).toBeInTheDocument();
    await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
    const socket = FakeSocket.instances[0];
    expect(socket.url).toBe("ws://localhost:8000/api/v1/ws/live");
    socket.open();
    await waitFor(() => expect(screen.getByText("chat.connected")).toBeInTheDocument());
    socket.receive("second line");
    await waitFor(() => expect(screen.getByText("second line")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("chat.placeholder"), {
      target: { value: "from the page" },
    });
    fireEvent.click(screen.getByRole("button", { name: "actions.send" }));
    expect(socket.sent).toEqual(["from the page"]);
  });

  it("sends a chat message over HTTP when the websocket is closed", async () => {
    mockUser = { username: "listener" };
    window.localStorage.setItem("derf_access_token", "listener-token");
    fetchChatMessages.mockResolvedValue([]);
    sendChatMessage.mockResolvedValueOnce({ id: 3, content: "posted without a socket" });
    render(<Chat />);
    await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
    fireEvent.change(screen.getByLabelText("chat.placeholder"), {
      target: { value: "posted without a socket" },
    });
    fireEvent.click(screen.getByRole("button", { name: "actions.send" }));
    await waitFor(() =>
      expect(sendChatMessage).toHaveBeenCalledWith("live", "posted without a socket"),
    );
    expect(screen.getByText("posted without a socket")).toBeInTheDocument();
  });
});

function metaDescription() {
  return document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
}

describe("community page meta descriptions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery = { id: "7" };
    for (const node of document.querySelectorAll('meta[name="description"]')) {
      node.remove();
    }
  });

  it.each([
    [Forum, "meta.pages.forum", fetchThreads],
    [Chat, "meta.pages.chat", fetchChatMessages],
  ])("sets a written description on the community list page", async (Page, key, load) => {
    load.mockResolvedValue([]);
    render(<Page />);
    await waitFor(() => expect(load).toHaveBeenCalled());
    expect(metaDescription()).toBe(key);
  });

  it("keeps a written description on a thread page before the thread loads", () => {
    fetchThread.mockReturnValue(new Promise(() => {}));
    fetchThreadPosts.mockReturnValue(new Promise(() => {}));
    render(<ForumThread />);
    expect(metaDescription()).toBe("meta.pages.forum");
  });

  it("uses the thread excerpt when the loaded thread has one", async () => {
    fetchThread.mockResolvedValueOnce({
      id: 7,
      title: "General",
      excerpt: "How we record metal at home.",
    });
    fetchThreadPosts.mockResolvedValueOnce([]);
    render(<ForumThread />);
    await waitFor(() => expect(screen.getByText("General")).toBeInTheDocument());
    expect(metaDescription()).toBe("How we record metal at home.");
  });

  it("falls back to the forum description when the thread has no excerpt", async () => {
    fetchThread.mockResolvedValueOnce({ id: 7, title: "General", excerpt: "" });
    fetchThreadPosts.mockResolvedValueOnce([]);
    render(<ForumThread />);
    await waitFor(() => expect(screen.getByText("General")).toBeInTheDocument());
    expect(metaDescription()).toBe("meta.pages.forum");
  });

  it("keeps a written description on a missing thread page", async () => {
    const missing = new Error("missing");
    missing.response = { status: 404 };
    fetchThread.mockRejectedValueOnce(missing);
    fetchThreadPosts.mockRejectedValueOnce(missing);
    render(<ForumThread />);
    await waitFor(() => expect(screen.getByText("404")).toBeInTheDocument());
    expect(metaDescription()).toBe("meta.pages.forum");
  });
});
