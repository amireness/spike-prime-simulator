using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;

internal static class RobotAcademy
{
    private const int Port = 8765;
    private const string Address = "http://127.0.0.1:8765/";
    private static readonly string Site = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "site");
    private static readonly Dictionary<string, string> Types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
    {
        { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" },
        { ".css", "text/css; charset=utf-8" }, { ".svg", "image/svg+xml" },
        { ".png", "image/png" }, { ".gif", "image/gif" }, { ".cur", "image/x-icon" },
        { ".mp3", "audio/mpeg" }, { ".json", "application/json" }
    };

    private static void Main(string[] args)
    {
        try
        {
            if (!File.Exists(Path.Combine(Site, "index.html")))
                throw new IOException("Extract the entire Robot Academy ZIP before starting the launcher.");
            var listener = new TcpListener(IPAddress.Loopback, Port);
            listener.Server.ExclusiveAddressUse = true;
            listener.Start();
            Console.WriteLine("Robot Academy is running at " + Address);
            Console.WriteLine("Keep this window open during class. Close it to stop.");
            if (Array.IndexOf(args, "--no-browser") < 0)
            {
                try { Process.Start(Address); }
                catch (System.ComponentModel.Win32Exception) { Console.WriteLine("Open the address above in your browser."); }
            }
            while (true)
            {
                var client = listener.AcceptTcpClient();
                ThreadPool.QueueUserWorkItem(_ => Serve(client));
            }
        }
        catch (SocketException)
        {
            Console.WriteLine("Port 8765 is already in use. If Robot Academy is already running, open " + Address);
            Console.WriteLine("Otherwise close the program using port 8765 and start Robot Academy again.");
            Console.ReadLine();
        }
        catch (IOException error)
        {
            Console.WriteLine(error.Message);
            Console.ReadLine();
        }
    }

    private static void Serve(TcpClient client)
    {
        using (client)
        {
            client.ReceiveTimeout = 3000;
            client.SendTimeout = 3000;
            try
            {
                var stream = client.GetStream();
                var header = new StringBuilder();
                while (header.Length < 16384)
                {
                    int next = stream.ReadByte();
                    if (next < 0) return;
                    header.Append((char)next);
                    int n = header.Length;
                    if (n >= 4 && header[n - 4] == '\r' && header[n - 3] == '\n' &&
                        header[n - 2] == '\r' && header[n - 1] == '\n') break;
                }
                var lines = header.ToString().Split(new[] { "\r\n" }, StringSplitOptions.None);
                var request = lines[0].Split(' ');
                if (request.Length != 3 || !Array.Exists(lines, line => line.Equals("Host: 127.0.0.1:8765", StringComparison.OrdinalIgnoreCase)))
                {
                    Reply(stream, "400 Bad Request", "text/plain", new byte[0], false);
                    return;
                }
                bool head = request[0] == "HEAD";
                if (request[0] != "GET" && !head)
                {
                    Reply(stream, "405 Method Not Allowed", "text/plain", new byte[0], false);
                    return;
                }
                string path = Uri.UnescapeDataString(request[1].Split('?')[0]);
                if (path == "/") path = "/index.html";
                string relative = path.TrimStart('/');
                if (!path.StartsWith("/") || relative.IndexOfAny(Path.GetInvalidPathChars()) >= 0 ||
                    relative.Contains("\\") || relative.Contains(":") ||
                    Array.Exists(relative.Split('/'), part => part == ".." || part == "." || part.EndsWith(".") || part.EndsWith(" ")))
                {
                    Reply(stream, "404 Not Found", "text/plain", new byte[0], head);
                    return;
                }
                string file = Path.Combine(Site, relative);
                if (!File.Exists(file))
                {
                    Reply(stream, "404 Not Found", "text/plain", new byte[0], head);
                    return;
                }
                string type;
                if (!Types.TryGetValue(Path.GetExtension(file), out type)) type = "application/octet-stream";
                Reply(stream, "200 OK", type, File.ReadAllBytes(file), head);
            }
            catch (IOException) { }
        }
    }

    private static void Reply(Stream stream, string status, string type, byte[] body, bool head)
    {
        var headers = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + "\r\nContent-Type: " + type +
            "\r\nContent-Length: " + body.Length + "\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n");
        stream.Write(headers, 0, headers.Length);
        if (!head) stream.Write(body, 0, body.Length);
    }
}
