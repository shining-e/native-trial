import { FirebaseAuthentication } from "@capacitor-firebase/authentication";

/** 接続を試すサーバー。公開リポジトリに書かず、ビルドのときに環境変数で渡す */
const SOCKET_HOST: string = import.meta.env.VITE_SOCKET_HOST ?? "";
const SOCKET_PROTOCOL = "auth-trial";
const SOCKET_TIMEOUT_MS = 10_000;

export async function signInWithGoogle(): Promise<string> {
  const { user } = await FirebaseAuthentication.signInWithGoogle();
  return user === null
    ? "ログイン: 利用者が返らない"
    : `ログイン: 成功（uid: ${user.uid}）`;
}

export async function showUser(): Promise<string> {
  const { user } = await FirebaseAuthentication.getCurrentUser();
  return user === null
    ? "ログイン: していない"
    : `ログイン: している（uid: ${user.uid}）`;
}

export async function refreshToken(): Promise<string> {
  await FirebaseAuthentication.getIdToken({ forceRefresh: true });
  return "トークンの取り直し: 成功";
}

export async function signOut(): Promise<string> {
  await FirebaseAuthentication.signOut();
  return "ログアウト: 成功";
}

/** アプリの画面（capacitor://localhost）から、トークンを渡して WebSocket をつなげるか */
export async function checkSocket(): Promise<string> {
  if (SOCKET_HOST === "") return "WebSocket: 接続先がビルドに入っていない";
  const { token } = await FirebaseAuthentication.getIdToken();
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`wss://${SOCKET_HOST}/api/socket`, [
      SOCKET_PROTOCOL,
      token,
    ]);
    const timer = window.setTimeout(() => {
      reject(new Error("返事がない"));
      socket.close();
    }, SOCKET_TIMEOUT_MS);
    socket.onmessage = ({ data }: MessageEvent<unknown>) => {
      window.clearTimeout(timer);
      resolve(data === "ok" ? "WebSocket: 成功" : "WebSocket: 知らない返事");
      socket.close();
    };
    socket.onclose = () => {
      window.clearTimeout(timer);
      reject(new Error("つながらなかった"));
    };
  });
}
