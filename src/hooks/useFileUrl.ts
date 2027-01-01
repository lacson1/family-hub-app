import { useEffect, useState } from 'react'
import { fetchFile } from '../services/api'

// Uploaded files need the signed-in session, so they are fetched and shown from a local object URL.
// Returns undefined while loading or when the file can't be shown.
export const useFileUrl = (url?: string): string | undefined => {
    const isUpload = !!url?.startsWith('/uploads/')
    const [loaded, setLoaded] = useState<{ url: string; objectUrl: string } | null>(null)

    useEffect(() => {
        if (!url || !isUpload) return
        let cancelled = false
        let objectUrl: string | undefined

        fetchFile(url)
            .then(blob => {
                if (cancelled) return
                objectUrl = URL.createObjectURL(blob)
                setLoaded({ url, objectUrl })
            })
            .catch(err => console.error('Error loading file:', err))

        return () => {
            cancelled = true
            if (objectUrl) URL.revokeObjectURL(objectUrl)
        }
    }, [url, isUpload])

    if (!isUpload) return url || undefined
    return loaded?.url === url ? loaded?.objectUrl : undefined
}
