import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../../Api/axios"; 
import toast, { Toaster } from "react-hot-toast";
import { Clock, Plus, MessageCircle } from "lucide-react";


export default function AdminAdded({togglePopup, setActiveChat, setMessages }) {
  const { id } = useParams();               // ✅ FIX 1

  const [status, setStatus] = useState("none");
  const [loading, setLoading] = useState(true);
  const [btnLoading, setBtnLoading] = useState(false);
  const [admin, setAdmin] = useState(null)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [loadingMyRequests, setLoadingMyRequests] = useState(true);
  // 🔹 Fetch admin profile + friend status
  useEffect(() => {
  api.get(`/api/admin/profile/${id}`)
    .then(res => {
      setAdmin(res.data.admin);
      setStatus(res.data.status || "none"); // ✅ FIX HERE
    })
    .catch(() => toast.error("Failed to load profile"))
    .finally(() => setLoading(false));
}, [id]);




  // 🔹 Send friend request
  const sendFriendRequest = async () => {   // ✅ FIX 3
    setBtnLoading(true);
    try {
      await api.post("/api/admin-friend/request", {
        admin_id: admin.id,
      });

      setStatus("pending");
      toast.success("Friend request sent");
    } catch (err) {
      toast.error(err.response?.data?.message || "Request failed");
    } finally {
      setBtnLoading(false);
    }
  };

  
  if (loading) {
  return (
    <div
      className="
        animate-pulse
        h-10
        w-32
        rounded-lg
        bg-gray-300
        dark:bg-gray-700
      "
    />
  );
}

  if (!admin) {
    return <p className="text-center mt-10">admin not found</p>;
  }

  return (
    <div>
   <Toaster position="top-right" />

      {/* Action Button */}
      {status === "accepted" && (
      <button
          onClick={async () => {
            try {
              setLoadingMessages(true)
              const { data } = await api.get(
                  `/api/chat/user/${admin.id}`
                );

                setActiveChat(data.chat);
                setMessages(data.messages);

                togglePopup();

            } catch (err) {
              toast.error("Failed to open chat");
              console.error(err);
            }
            finally{
              setLoadingMessages(false)
            }
          }}
          className="inline-flex items-center gap-2 px-2 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold text-sm transition"
        >{ loadingMessages ?
          <span className="
                animate-spin
                h-4
                w-4
                border-2
                border-white
                border-t-transparent
                rounded-full inline-flex items-center gap-2
            " />
          :
           <>
          <MessageCircle size={15} />
          Message
      </>}
        </button>
    )}

      {status === "pending" && (
        <button disabled className="inline-flex items-center gap-2 px-2 py-2.5 rounded-xl bg-gray-200 hover:bg-gray-300 disabled:opacity-50 text-gray-600 font-semibold text-sm transition">
          <Clock size={15} />
          Pending
                                       
        </button>
      )}

      {status === "none" && (
        <button onClick={sendFriendRequest} className="inline-flex items-center gap-2 px-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm transition">
          {
            btnLoading ?
             <p className=" rounded-lg text-xs flex items-center gap-2">
      <span className="animate-spin h-6 w-6 my-10 border-2 border-white border-t-transparent rounded-full"></span>
    </p>
          :
           <>
          <Plus size={15} />
          Add Friend
      </>
        }
        </button>
      )}

    </div>
  );
}
