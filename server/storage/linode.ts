import AWS from 'aws-sdk';
import path from 'path';

// Disable AWS credential chain to prevent EC2 metadata lookup
AWS.config.update({
  maxRetries: 3,
  httpOptions: { timeout: 30000 }
});

// Configure AWS S3 client for Linode Object Storage
const s3 = new AWS.S3({
  endpoint: process.env.LINODE_OBJECT_STORAGE_ENDPOINT || 'https://us-east-1.linodeobjects.com',
  accessKeyId: process.env.LINODE_ACCESS_KEY_ID!,
  secretAccessKey: process.env.LINODE_SECRET_ACCESS_KEY!,
  region: process.env.LINODE_REGION || 'us-east-1',
  s3ForcePathStyle: true, // Required for Linode Object Storage
  signatureVersion: 'v4',
  useAccelerateEndpoint: false,
  s3DisableBodySigning: false,
});

const bucketName = process.env.LINODE_BUCKET_NAME || 'sportsapp';

export interface UploadedFile {
  url: string;
  filename: string;
}

export async function uploadToLinode(file: Express.Multer.File): Promise<UploadedFile> {
  const filename = `${Date.now()}-${path.basename(file.originalname)}`;
  
  const uploadParams = {
    Bucket: bucketName,
    Key: filename,
    Body: file.buffer,
    ContentType: file.mimetype,
    ACL: 'public-read', // Since your bucket has public read/write permissions
  };

  try {
    const result = await s3.upload(uploadParams).promise();
    
    // Since bucket is public, we can use the direct URL
    const publicUrl = `${process.env.LINODE_OBJECT_STORAGE_ENDPOINT}/${bucketName}/${filename}`;
    
    return {
      url: publicUrl,
      filename: filename,
    };
  } catch (error) {
    console.error('Error uploading file to Linode:', error);
    throw error;
  }
}

export async function deleteFromLinode(filename: string): Promise<void> {
  const deleteParams = {
    Bucket: bucketName,
    Key: filename,
  };

  try {
    await s3.deleteObject(deleteParams).promise();
  } catch (error) {
    console.error('Error deleting file from Linode:', error);
    throw error;
  }
}

// Optional: Function to check if file exists
export async function fileExistsInLinode(filename: string): Promise<boolean> {
  const params = {
    Bucket: bucketName,
    Key: filename,
  };

  try {
    await s3.headObject(params).promise();
    return true;
  } catch (error) {
    return false;
  }
}

// Optional: Function to list files in bucket
export async function listFilesInLinode(prefix?: string): Promise<string[]> {
  const params = {
    Bucket: bucketName,
    Prefix: prefix,
  };

  try {
    const result = await s3.listObjectsV2(params).promise();
    return result.Contents?.map((obj: AWS.S3.Object) => obj.Key || '') || [];
  } catch (error) {
    console.error('Error listing files from Linode:', error);
    throw error;
  }
}
