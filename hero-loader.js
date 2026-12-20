import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import wardenURL from './assets/warden.glb'

export const loadHero=()=>new GLTFLoader().loadAsync(wardenURL)
