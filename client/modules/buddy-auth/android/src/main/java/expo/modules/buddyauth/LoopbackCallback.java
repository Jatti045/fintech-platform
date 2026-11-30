package expo.modules.buddyauth;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** One short-lived, loopback-only OAuth receiver. It never interprets the authorization code. */
final class LoopbackCallback implements AutoCloseable {
  private static final String PATH = "/fundleaf/chatgpt/callback";
  private static final int MAX_HEADERS = 16384;
  private final ServerSocket listener = new ServerSocket();
  private final AtomicReference<String> result = new AtomicReference<>();
  private final long deadline = System.nanoTime() + TimeUnit.MINUTES.toNanos(5);
  final String state;

  LoopbackCallback(String state) throws IOException {
    this.state = state;
    try {
      listener.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), 0), 4);
      listener.setSoTimeout(1000);
    } catch (IOException error) {
      listener.close();
      throw error;
    }
    new Thread(this::listen, "FundleafOAuthCallback").start();
  }

  int port() {
    return listener.getLocalPort();
  }

  String take() {
    return result.getAndSet(null);
  }

  private void listen() {
    try {
      while (!listener.isClosed() && System.nanoTime() < deadline) {
        try (Socket socket = listener.accept()) {
          socket.setSoTimeout(1000);
          String target = matchingTarget(readRequestLine(socket.getInputStream()), state);
          if (target != null) result.set(target);
          try {
            sendPage(socket, target != null);
          } finally {
            if (target != null) close();
          }
        } catch (SocketTimeoutException ignored) {
          // Check expiry and cancellation after each bounded wait.
        } catch (IOException ignored) {
          // A browser may close a speculative connection before sending a request.
        }
      }
    } finally {
      close();
    }
  }

  private static String readRequestLine(InputStream stream) throws IOException {
    long end = System.nanoTime() + TimeUnit.SECONDS.toNanos(2);
    ByteArrayOutputStream header = new ByteArrayOutputStream();
    int lastFour = 0;
    stream = new java.io.BufferedInputStream(stream);
    while (header.size() < MAX_HEADERS && System.nanoTime() < end) {
      int next = stream.read();
      if (next < 0 || next > 127) break;
      header.write(next);
      lastFour = (lastFour << 8) | next;
      if (lastFour == 0x0d0a0d0a) {
        String request = header.toString(StandardCharsets.US_ASCII.name());
        int firstEnd = request.indexOf("\r\n");
        return request.substring(0, firstEnd);
      }
    }
    return "";
  }

  static String matchingTarget(String request, String state) {
    String[] parts = request.split(" ");
    if (parts.length != 3 || !parts[0].equals("GET") || !parts[2].startsWith("HTTP/1.")) return null;
    try {
      URI target = URI.create(parts[1]);
      if (target.isAbsolute() || target.getRawAuthority() != null || target.getRawFragment() != null
          || !PATH.equals(target.getRawPath()) || target.getRawQuery() == null) return null;
      int matches = 0;
      for (String field : target.getRawQuery().split("&")) {
        if (field.startsWith("state=")) {
          if (!field.equals("state=" + state)) return null;
          matches++;
        }
      }
      return matches == 1 ? parts[1] : null;
    } catch (IllegalArgumentException ignored) {
      return null;
    }
  }

  private static void sendPage(Socket socket, boolean accepted) throws IOException {
    String body = accepted
        ? "<!doctype html><meta name=viewport content=\"width=device-width\"><title>Fundleaf</title>"
            + "<h1>Return to Fundleaf</h1><p>Close this browser tab to finish connecting ChatGPT.</p>"
        : "Invalid callback.";
    String headers = "HTTP/1.1 " + (accepted ? "200 OK" : "400 Bad Request")
        + "\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store"
        + "\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'none'; frame-ancestors 'none'"
        + "\r\nConnection: close\r\nContent-Length: " + body.length() + "\r\n\r\n";
    socket.getOutputStream().write((headers + body).getBytes(StandardCharsets.US_ASCII));
  }

  @Override
  public void close() {
    try {
      listener.close();
    } catch (IOException ignored) {
      // The socket is already closed.
    }
  }
}
