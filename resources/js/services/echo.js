
import Echo from "laravel-echo";
import Pusher from "pusher-js";
import api from "../Api/axios";

window.Pusher = Pusher;

const appKey = process.env.MIX_REVERB_APP_KEY;

if (!appKey) {
    throw new Error("Missing MIX_REVERB_APP_KEY");
}

const echo = new Echo({
    broadcaster: "reverb",
    key: appKey,

    wsHost: process.env.MIX_REVERB_HOST || "127.0.0.1",
    wsPort: Number(process.env.MIX_REVERB_PORT || 8080),
    wssPort: Number(process.env.MIX_REVERB_PORT || 8080),

    forceTLS: (process.env.MIX_REVERB_SCHEME || "http") === "https",
    enabledTransports: ["ws", "wss"],

    authorizer: (channel) => ({
        authorize: async (socketId, callback) => {
            try {
                const response = await api.post(
                    "/api/broadcasting/auth",
                    {
                        socket_id: socketId,
                        channel_name: channel.name,
                    }
                );

                callback(false, response.data);

            } catch (error) {
                console.error(
                    "BROADCAST AUTH ERROR:",
                    error.response?.status,
                    error.response?.data || error
                );

                callback(true, error);
            }
        },
    }),
});

window.Echo = echo;

export default echo;
