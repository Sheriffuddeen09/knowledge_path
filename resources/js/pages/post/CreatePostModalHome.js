import { useState } from "react";
import {FileText, Film, Images, Clapperboard, X} from "lucide-react";
import PostDescriptionOnly from "./PostDescriptionOnly";
import PostImageVideoDescription from "./PostImageVideoDescription";
export default function CreatePostModalHome({text, setText, visibility, setVisibility, submitPost, loading, onClose,
    handleSelectImages, video, imagePost, handleVideoUpload, images, selected,setSelected
}) {
const options = [
{
id:"post-description", title:"Post Description", description:"Create a text only post.", icon:<FileText size={25}/>
}, {
id:"post-all", title:"Post Full", description:"Upload image, video and description.", icon:<Images size={25}/>
}
];
 
if(selected === "post-description"){
return(
<PostDescriptionOnly
closeModal={() => {setSelected(null)}}
text={text} setText={setText}
loading={loading} submitPost={submitPost}
visibility={visibility} setVisibility={setVisibility}
/>
)
}

if(selected === "post-all"){
return(
<PostImageVideoDescription
closeModal={() => setSelected(null)} images={images}
text={text} setText={setText} loading={loading} submitPost={submitPost}
visibility={visibility} setVisibility={setVisibility} handleVideoUpload={handleVideoUpload}
handleSelectImages={handleSelectImages} imagePost={imagePost} video={video}
/>
)
}
return (
<div>
<div
className=" bg-[var(--bg-color)] text-[var(--text-color)]
w-[95%]
md:w-[700px]
rounded-xl
shadow-xl
p-2 sm:p-5 border border-green-500
">
<div
className=" flex
justify-between
items-center
mb-5
">
<h2
className=" font-bold
text-2xl ">
Create Post
</h2>
<button className="cursor-pointer" onClick={onClose}>
<X />
</button>
</div>
<div
className=" grid
md:grid-cols-2 grid-cols-1
gap-2 sm:gap-5
">
{options.map((item)=>(
<button
key={item.id}
onClick={()=>setSelected(item.id)}
className=" border
rounded-xl
p-5
text-left
shadow-sm
hover:shadow-lg
transition
duration-300
hover:-translate-y-1
">
<div
className=" w-14
h-14
rounded-full
bg-blue-100
text-blue-600
flex
items-center
justify-center
mb-3
">
{item.icon}
</div>
<h2
className=" font-bold
text-lg
">
{item.title}
</h2>
<p
className=" text-sm 
mt-2
">
{item.description}
</p>
</button>
))}
</div>
</div>
</div>
);
}